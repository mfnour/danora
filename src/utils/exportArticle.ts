import {
  AlignmentType,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import { sanitizeFilename } from './articleLogic';

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function parseInlineRuns(text: string): TextRun[] {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g).filter(Boolean);
  return parts.map((part) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return new TextRun({
        text: part.slice(2, -2),
        bold: true,
        rightToLeft: true,
        font: 'Vazirmatn',
      });
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return new TextRun({
        text: part.slice(1, -1),
        italics: true,
        rightToLeft: true,
        font: 'Vazirmatn',
      });
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return new TextRun({
        text: part.slice(1, -1),
        font: 'IBM Plex Mono',
        rightToLeft: false,
      });
    }
    return new TextRun({
      text: part,
      rightToLeft: true,
      font: 'Vazirmatn',
    });
  });
}

export async function exportToDocx(
  markdown: string,
  title: string,
  meta?: { journalName?: string; articleType?: string; citationStyle?: string },
): Promise<void> {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const children: Array<Paragraph | Table> = [];

  if (meta?.journalName || meta?.articleType) {
    children.push(
      new Paragraph({
        bidirectional: true,
        alignment: AlignmentType.RIGHT,
        spacing: { after: 160 },
        children: [
          new TextRun({
            text: [meta.journalName, meta.articleType, meta.citationStyle]
              .filter(Boolean)
              .join('  ·  '),
            size: 18,
            color: '6D28D9',
            rightToLeft: true,
            font: 'Vazirmatn',
          }),
        ],
      }),
    );
  }

  let i = 0;
  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) {
      children.push(new Paragraph({ spacing: { after: 80 }, children: [] }));
      i++;
      continue;
    }

    // Markdown table block
    if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const dataRows = tableLines.filter((tl) => !/^\|[\s:|-]+\|$/.test(tl));
      if (dataRows.length > 0) {
        const rows = dataRows.map((rowStr, rIdx) => {
          const cells = rowStr
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((c) => c.trim());
          return new TableRow({
            children: cells.map(
              (cellText) =>
                new TableCell({
                  children: [
                    new Paragraph({
                      bidirectional: true,
                      alignment: AlignmentType.RIGHT,
                      children: [
                        new TextRun({
                          text: cellText,
                          bold: rIdx === 0,
                          size: 20,
                          rightToLeft: true,
                          font: 'Vazirmatn',
                        }),
                      ],
                    }),
                  ],
                }),
            ),
          });
        });
        children.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            visuallyRightToLeft: true,
            rows,
          }),
        );
      }
      continue;
    }

    if (line.startsWith('# ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_1,
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { before: 240, after: 120 },
          children: parseInlineRuns(line.slice(2).trim()),
        }),
      );
    } else if (line.startsWith('## ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_2,
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { before: 200, after: 100 },
          children: parseInlineRuns(line.slice(3).trim()),
        }),
      );
    } else if (line.startsWith('### ')) {
      children.push(
        new Paragraph({
          heading: HeadingLevel.HEADING_3,
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { before: 160, after: 80 },
          children: parseInlineRuns(line.slice(4).trim()),
        }),
      );
    } else if (/^[-*]\s+/.test(line)) {
      children.push(
        new Paragraph({
          bullet: { level: 0 },
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { after: 60 },
          children: parseInlineRuns(line.replace(/^[-*]\s+/, '')),
        }),
      );
    } else if (/^\d+\.\s+/.test(line)) {
      children.push(
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.RIGHT,
          spacing: { after: 60 },
          children: parseInlineRuns(line),
        }),
      );
    } else if (line === '---') {
      children.push(new Paragraph({ spacing: { before: 100, after: 100 }, children: [] }));
    } else {
      children.push(
        new Paragraph({
          bidirectional: true,
          alignment: AlignmentType.JUSTIFIED,
          spacing: { after: 120, line: 340 },
          children: parseInlineRuns(line),
        }),
      );
    }

    i++;
  }

  const doc = new Document({
    title,
    creator: 'DANORA Research Studio',
    sections: [
      {
        properties: {},
        children,
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, `${sanitizeFilename(title)}.docx`);
}

export function exportToMarkdown(content: string, title: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}.md`);
}

export function exportToText(content: string, title: string): void {
  const plain = content
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .trim();
  const blob = new Blob([plain], { type: 'text/plain;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}.txt`);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderInlineSafeHtml(text: string): string {
  return escapeHtml(text)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

export function exportToHtml(
  markdown: string,
  title: string,
  meta?: { journalName?: string; articleType?: string },
): void {
  const bodyBlocks: string[] = [];
  for (const raw of markdown.replace(/\r\n/g, '\n').split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith('# ')) bodyBlocks.push(`<h1>${renderInlineSafeHtml(line.slice(2))}</h1>`);
    else if (line.startsWith('## ')) bodyBlocks.push(`<h2>${renderInlineSafeHtml(line.slice(3))}</h2>`);
    else if (line.startsWith('### ')) bodyBlocks.push(`<h3>${renderInlineSafeHtml(line.slice(4))}</h3>`);
    else if (/^[-*]\s+/.test(line)) bodyBlocks.push(`<li>${renderInlineSafeHtml(line.replace(/^[-*]\s+/, ''))}</li>`);
    else if (line === '---') bodyBlocks.push('<hr />');
    else bodyBlocks.push(`<p>${renderInlineSafeHtml(line)}</p>`);
  }

  const safeTitle = escapeHtml(title);
  const metaLine = [meta?.journalName, meta?.articleType]
    .filter((v): v is string => Boolean(v))
    .map(escapeHtml)
    .join(' · ');

  const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<title>${safeTitle}</title>
<style>
  body { font-family: "Vazirmatn", Tahoma, sans-serif; max-width: 780px; margin: 40px auto; padding: 0 24px; color: #171522; line-height: 1.9; direction: rtl; }
  .meta { color: #6d28d9; font-size: 13px; margin-bottom: 16px; }
  h1 { font-size: 24px; margin-bottom: 12px; }
  h2 { font-size: 19px; border-bottom: 1px solid #e5e2ee; padding-bottom: 6px; margin-top: 24px; }
  h3 { font-size: 16px; margin-top: 18px; }
  p { text-align: justify; margin: 0 0 12px; }
  li { margin-bottom: 6px; }
  hr { border: 0; border-top: 1px solid #e5e2ee; margin: 20px 0; }
  code { background: #f3effe; padding: 2px 6px; border-radius: 4px; direction: ltr; unicode-bidi: embed; }
</style>
</head>
<body>
  ${metaLine ? `<div class="meta">${metaLine}</div>` : ''}
  ${bodyBlocks.join('\n  ')}
</body>
</html>`;

  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}.html`);
}

export function exportToLatex(markdown: string, title: string): void {
  const esc = (s: string) =>
    s.replace(/\\/g, '\\textbackslash{}').replace(/([%$&#_{}])/g, '\\$1');
  const body = markdown
    .split('\n')
    .map((line) => {
      const t = line.trim();
      if (t.startsWith('# ')) return `\\section*{${esc(t.slice(2))}}`;
      if (t.startsWith('## ')) return `\\subsection*{${esc(t.slice(3))}}`;
      if (t.startsWith('### ')) return `\\subsubsection*{${esc(t.slice(4))}}`;
      if (/^[-*]\s+/.test(t)) return `\\item ${esc(t.replace(/^[-*]\s+/, ''))}`;
      return esc(t);
    })
    .join('\n');

  const tex = `\\documentclass[12pt,a4paper]{article}
\\usepackage{xepersian}
\\settextfont{Vazirmatn}
\\title{${esc(title)}}
\\begin{document}
\\maketitle
${body}
\\end{document}
`;
  const blob = new Blob([tex], { type: 'application/x-tex;charset=utf-8' });
  triggerDownload(blob, `${sanitizeFilename(title)}.tex`);
}
