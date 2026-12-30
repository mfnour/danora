import type { ChatAttachment } from '../types';
import { createId } from './articleLogic';
import { authHeaders } from './authSession';

const MAX_FILE_SIZE_BYTES = 12 * 1024 * 1024; // 12MB

function fileToBase64(file: File): Promise<{ base64: string; dataUrl: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const commaIndex = dataUrl.indexOf(',');
      const base64 = commaIndex >= 0 ? dataUrl.slice(commaIndex + 1) : '';
      resolve({ base64, dataUrl });
    };
    reader.onerror = () => reject(new Error('خواندن فایل ناموفق بود.'));
    reader.readAsDataURL(file);
  });
}

export async function processUploadedFile(file: File): Promise<ChatAttachment> {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error(`حجم فایل «${file.name}» بیش از ۱۲ مگابایت است.`);
  }

  const name = file.name;
  const lower = name.toLowerCase();
  const mime = (file.type || '').toLowerCase();
  const { base64, dataUrl } = await fileToBase64(file);

  // Image files -> send directly to Gemini multimodal
  if (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp|gif)$/.test(lower)
  ) {
    const resolvedMime = mime.startsWith('image/')
      ? mime
      : lower.endsWith('.png')
        ? 'image/png'
        : lower.endsWith('.webp')
          ? 'image/webp'
          : lower.endsWith('.gif')
            ? 'image/gif'
            : 'image/jpeg';
    return {
      id: createId('att'),
      name,
      mimeType: resolvedMime,
      size: file.size,
      kind: 'image',
      data: base64,
      previewUrl: dataUrl,
    };
  }

  // PDF files -> send directly to Gemini Interactions API as document block
  if (mime === 'application/pdf' || lower.endsWith('.pdf')) {
    return {
      id: createId('att'),
      name,
      mimeType: 'application/pdf',
      size: file.size,
      kind: 'pdf',
      data: base64,
    };
  }

  // Word, Excel, CSV, Markdown, TXT, JSON, RTF, TeX -> parse via backend /api/files/parse
  const response = await fetch('/api/files/parse', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      name,
      mimeType: mime,
      data: base64,
    }),
  });

  const payload = (await response.json()) as {
    kind?: 'document' | 'spreadsheet' | 'note';
    extractedText?: string;
    error?: string;
  };

  if (!response.ok || !payload.extractedText) {
    throw new Error(payload.error || `خطا در پردازش فایل «${name}».`);
  }

  return {
    id: createId('att'),
    name,
    mimeType: mime || 'text/plain',
    size: file.size,
    kind: payload.kind || 'note',
    extractedText: payload.extractedText,
  };
}
