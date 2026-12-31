import { useEffect, useMemo, useRef, useState, type DragEvent, type KeyboardEvent } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  Copy,
  FileSpreadsheet,
  FileText,
  FileType,
  GitBranch,
  Image as ImageIcon,
  Paperclip,
  PanelLeftOpen,
  Pencil,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Square,
  X,
} from 'lucide-react';
import type {
  AcademicLevelProfile,
  ArticleFormatProfile,
  ArticleTypeProfile,
  AuthUserSubscriptionSummary,
  ChatAttachment,
  ChatMessage,
  ChatSession,
  JournalProfile,
  Library,
  ModelTierId,
  SkillFile,
} from '../types';
import { authHeaders } from '../utils/authSession';
import { formatPersianNumber } from '../utils/articleLogic';
import { getModelConfig } from '../data/defaults';
import { selectModelForPrompt } from '../utils/modelRouter';
import {
  getBestAllowedModelId,
  resolveEffectiveUserSubscription,
} from '../utils/subscriptionAccess';
import { BRAND_LOCKUP, BRAND_TAGLINE } from '../utils/appRoutes';
import { BrandAvatar } from './BrandAvatar';
import { ModelClassificationTable, PowerMeter } from './ModelClassificationTable';
import { processUploadedFile } from '../utils/fileUpload';
import {
  exportToDocx,
  exportToHtml,
  exportToMarkdown,
  exportToText,
} from '../utils/exportArticle';

interface ChatViewProps {
  chat: ChatSession | null;
  draftConfig: {
    libraryId?: string;
    categoryId?: string;
    journalId?: string;
    formatId?: string;
    levelId?: string;
    articleTypeId?: string;
    modelId: ModelTierId;
    autoModel?: boolean;
  };
  onUpdateConfig: (patch: Partial<ChatViewProps['draftConfig']>) => void;
  libraries: Library[];
  journals: JournalProfile[];
  formats: ArticleFormatProfile[];
  levels: AcademicLevelProfile[];
  articleTypes: ArticleTypeProfile[];
  skills: SkillFile[];
  onToggleSkill: (skillId: string) => void;
  isStreaming: boolean;
  onSendMessage: (text: string, attachments: ChatAttachment[]) => void;
  onStopStreaming: () => void;
  onRegenerateLast: () => void;
  onEditUserMessage?: (messageId: string, newContent: string) => void;
  onBranchChat?: (upToMessageId: string) => void;
  onOpenArtifact: (title: string, content: string) => void;
  onPrintPdf: (title: string, content: string) => void;
  onNavigateView: (view: 'journals' | 'skills' | 'libraries') => void;
  disabledModels?: ModelTierId[];
  subscriptionSummary?: AuthUserSubscriptionSummary;
  userRole?: 'admin' | 'user';
  onOpenSubscriptions?: () => void;
}

function AttachmentIcon({ kind }: { kind: ChatAttachment['kind'] }) {
  if (kind === 'image') return <ImageIcon className="h-3.5 w-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />;
  if (kind === 'spreadsheet') return <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />;
  if (kind === 'pdf') return <FileType className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />;
  return <FileText className="h-3.5 w-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />;
}

export function ChatView({
  chat,
  draftConfig,
  onUpdateConfig,
  libraries,
  journals,
  formats,
  levels,
  articleTypes,
  skills,
  onToggleSkill,
  isStreaming,
  onSendMessage,
  onStopStreaming,
  onRegenerateLast,
  onEditUserMessage,
  onBranchChat,
  onOpenArtifact,
  onPrintPdf,
  onNavigateView,
  disabledModels = [],
  subscriptionSummary,
  userRole,
  onOpenSubscriptions,
}: ChatViewProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<ChatAttachment[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [contextOpen, setContextOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [exportMsgId, setExportMsgId] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [threadQuery, setThreadQuery] = useState('');
  const [editingMsgId, setEditingMsgId] = useState<string | null>(null);
  const [editingText, setEditingText] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const normalizedQuery = threadQuery.trim().toLowerCase();
  const visibleMessages = useMemo(() => {
    const all = chat?.messages || [];
    if (!normalizedQuery) return all;
    return all.filter((m) => m.content.toLowerCase().includes(normalizedQuery));
  }, [chat?.messages, normalizedQuery]);

  const activeConfig = chat
    ? {
        libraryId: chat.libraryId,
        categoryId: chat.categoryId,
        journalId: chat.journalId,
        formatId: chat.formatId,
        levelId: chat.levelId,
        articleTypeId: chat.articleTypeId,
        modelId: chat.modelId,
        autoModel: chat.autoModel ?? false,
      }
    : draftConfig;

  const effectiveSub = useMemo(
    () =>
      subscriptionSummary ??
      resolveEffectiveUserSubscription({ role: userRole, accountType: 'student' }),
    [subscriptionSummary, userRole],
  );
  const maxAllowedPowerRank = userRole === 'admin' ? 5 : effectiveSub.allowedPowerRank;

  const isAutoMode = Boolean(activeConfig.autoModel);
  const autoSelection = useMemo(
    () => selectModelForPrompt(input.trim() || (attachments.length ? 'فایل‌های پیوست‌شده را تحلیل و ساختاردهی کن.' : ''), attachments, maxAllowedPowerRank),
    [input, attachments, maxAllowedPowerRank],
  );
  const effectiveModelId = getBestAllowedModelId(
    isAutoMode ? autoSelection.modelId : activeConfig.modelId,
    maxAllowedPowerRank,
    disabledModels,
    userRole,
  );
  const selectedModel = getModelConfig(effectiveModelId);
  const [priceQuote, setPriceQuote] = useState<{ modelId: string; input: { totalToman: number; taxToman: number }; output: { totalToman: number; taxToman: number }; validUntil: string } | null>(null);
  useEffect(() => {
    let active = true;
    const readQuote = async () => {
      try {
        const result = await fetch('/api/models/quote?modelId=' + encodeURIComponent(effectiveModelId), { headers: authHeaders(), cache: 'no-store', credentials: 'same-origin' });
        if (!result.ok) throw new Error('quote unavailable');
        const quote = await result.json();
        if (active) setPriceQuote(quote);
      } catch { if (active) setPriceQuote(null); }
    };
    setPriceQuote(null);
    void readQuote();
    const timer = window.setInterval(() => void readQuote(), 15000);
    return () => { active = false; window.clearInterval(timer); };
  }, [effectiveModelId]);

  const selectedJournal = journals.find((j) => j.id === activeConfig.journalId);
  const selectedArticleType = articleTypes.find((t) => t.id === activeConfig.articleTypeId);
  const selectedLibrary = libraries.find((l) => l.id === activeConfig.libraryId);
  const enabledSkillsCount = skills.filter((s) => s.enabled).length;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [chat?.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [input]);

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;
    setUploading(true);
    setUploadError(null);
    const added: ChatAttachment[] = [];
    for (const f of files.slice(0, 6)) {
      try {
        const parsed = await processUploadedFile(f);
        added.push(parsed);
      } catch (err) {
        setUploadError(err instanceof Error ? err.message : 'خطا در افزودن فایل.');
      }
    }
    if (added.length > 0) {
      setAttachments((prev) => [...prev, ...added].slice(0, 8));
    }
    setUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) {
      void handleFiles(e.dataTransfer.files);
    }
  };

  const submit = () => {
    const trimmed = input.trim();
    if ((!trimmed && attachments.length === 0) || isStreaming || uploading) return;
    if (!priceQuote || priceQuote.modelId !== effectiveModelId || Date.parse(priceQuote.validUntil) <= Date.now()) {
      setUploadError('تعرفه معتبر مدل در دسترس نیست. چند لحظه صبر کنید یا مدل دیگری انتخاب کنید.'); return;
    }
    onSendMessage(trimmed || 'فایل‌های پیوست‌شده را تحلیل و ساختاردهی کن.', attachments);
    setInput('');
    setAttachments([]);
    setUploadError(null);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  };

  const copyMessage = async (msg: ChatMessage) => {
    await navigator.clipboard.writeText(msg.content);
    setCopiedMsgId(msg.id);
    setTimeout(() => setCopiedMsgId(null), 1600);
  };

  const renderComposer = (compact: boolean) => (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`relative mx-auto w-full max-w-[780px] rounded-2xl border bg-white transition-all dark:bg-[#1A1726] ${
        isDragging
          ? 'border-[#7C3AED] ring-4 ring-[#7C3AED]/15'
          : 'border-[#DFDAEC] shadow-[0_6px_30px_-16px_rgba(76,29,149,0.2)] focus-within:border-[#8B5CF6] dark:border-[#2E2942] dark:focus-within:border-[#7C3AED]'
      }`}
    >
      {/* Drag overlay */}
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center rounded-2xl bg-[#F5F1FE]/92 text-[14px] font-semibold text-[#5B21B6] dark:bg-[#231B3A]/92 dark:text-[#DDD6FE]">
          فایل‌ها را اینجا رها کنید (Word, PDF, اکسل، تصویر، نوت)
        </div>
      )}

      {/* Attachments strip */}
      {(attachments.length > 0 || uploading) && (
        <div className="flex flex-wrap gap-2 border-b border-[#EFEBF7] px-3.5 pt-3 pb-2.5 dark:border-[#29243B]">
          {attachments.map((att) => (
            <div
              key={att.id}
              className="flex items-center gap-2 rounded-xl border border-[#E5E0F0] bg-[#FAF8FE] py-1 pr-2.5 pl-1.5 text-[12px] text-[#2B263D] dark:border-[#322C47] dark:bg-[#221E32] dark:text-[#E5E1F2]"
            >
              {att.kind === 'image' && att.previewUrl ? (
                <img
                  src={att.previewUrl}
                  alt={att.name}
                  className="h-6 w-6 rounded-md object-cover"
                />
              ) : (
                <AttachmentIcon kind={att.kind} />
              )}
              <span className="max-w-[160px] truncate">{att.name}</span>
              <button
                type="button"
                onClick={() => setAttachments((prev) => prev.filter((a) => a.id !== att.id))}
                aria-label={`حذف پیوست ${att.name}`}
                className="rounded-md p-0.5 text-[#7A7390] hover:bg-black/5 hover:text-rose-600 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
          {uploading && (
            <span className="self-center text-[12px] text-[#6D28D9] dark:text-[#C4B5FD]">
              در حال پردازش فایل...
            </span>
          )}
        </div>
      )}

      {uploadError && (
        <div className="border-b border-rose-100 bg-rose-50/70 px-3.5 py-2 text-[12px] text-rose-700 dark:border-rose-900/40 dark:bg-rose-950/30 dark:text-rose-300">
          {uploadError}
        </div>
      )}

      {/* Expandable Article Context Selector Panel */}
      {contextOpen && (
        <div className="grid grid-cols-1 gap-2.5 border-b border-[#EFEBF7] bg-[#FAF8FE] px-3.5 py-3 sm:grid-cols-2 lg:grid-cols-3 dark:border-[#29243B] dark:bg-[#171422]">
          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              مجله هدف
            </label>
            <select
              value={activeConfig.journalId || ''}
              onChange={(e) => onUpdateConfig({ journalId: e.target.value || undefined })}
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              <option value="">بدون مجله مشخص</option>
              {journals.map((j) => (
                <option key={j.id} value={j.id}>
                  {j.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              نوع / مدل مقاله
            </label>
            <select
              value={activeConfig.articleTypeId || ''}
              onChange={(e) => onUpdateConfig({ articleTypeId: e.target.value || undefined })}
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              <option value="">انتخاب آزاد</option>
              {articleTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              فرمت مقاله‌نویسی
            </label>
            <select
              value={activeConfig.formatId || ''}
              onChange={(e) => onUpdateConfig({ formatId: e.target.value || undefined })}
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              <option value="">فرمت پیش‌فرض</option>
              {formats.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              سطح علمی
            </label>
            <select
              value={activeConfig.levelId || ''}
              onChange={(e) => onUpdateConfig({ levelId: e.target.value || undefined })}
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              {!levels.some((l) => l.name === 'سطح عمومی') && (
                <option value="">سطح عمومی</option>
              )}
              {levels.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              کتابخانه
            </label>
            <select
              value={activeConfig.libraryId || ''}
              onChange={(e) =>
                onUpdateConfig({
                  libraryId: e.target.value || undefined,
                  categoryId: undefined,
                })
              }
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              <option value="">خارج از کتابخانه</option>
              {libraries.map((lib) => (
                <option key={lib.id} value={lib.id}>
                  {lib.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-medium text-[#6C6582] dark:text-[#9F98B4]">
              دسته‌بندی
            </label>
            <select
              value={activeConfig.categoryId || ''}
              disabled={!selectedLibrary}
              onChange={(e) => onUpdateConfig({ categoryId: e.target.value || undefined })}
              className="w-full rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none disabled:opacity-50 dark:border-[#322C47] dark:bg-[#201C2E] dark:text-[#ECEAF5]"
            >
              <option value="">بدون دسته</option>
              {selectedLibrary?.categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Active Model Summary inside Level & Model Settings */}
          <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[#E5E0F0] bg-white px-3.5 py-2.5 dark:border-[#2C273F] dark:bg-[#1E1A2C]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px]">
                <span className="font-medium text-[#6C6582] dark:text-[#9F98B4]">
                  {isAutoMode ? 'حالت خودکار فعال:' : 'مدل انتخاب‌شده:'}
                </span>
                <span
                  dir="ltr"
                  className="font-mono text-[12.5px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]"
                >
                  {selectedModel.name}
                </span>
                <span aria-hidden="true" className="text-[#C7C0D6]">·</span>
                <span className="text-[#4E4764] dark:text-[#CFC9E2]">
                  {selectedModel.intelligenceLevel}
                </span>
                <span aria-hidden="true" className="text-[#C7C0D6]">·</span>
                <PowerMeter tier={selectedModel.powerTier} rank={selectedModel.powerRank} compact />
              </div>
              <div className="flex items-center gap-3 text-[11.5px] font-medium">
                {!isAutoMode && (
                  <button
                    type="button"
                    onClick={() => onUpdateConfig({ autoModel: true })}
                    className="inline-flex items-center gap-1 text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>فعال‌سازی خودکار</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setContextOpen(false);
                    setModelMenuOpen(true);
                  }}
                  className="text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                >
                  تغییر از جدول مدل‌ها
                </button>
              </div>
            </div>
            <p className="mt-1 text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
              {isAutoMode
                ? autoSelection.reason
                : `کاربرد اصلی: ${selectedModel.coreUseCase}`}
            </p>
          </div>

          {/* Skills quick toggles */}
          <div className="sm:col-span-2 lg:col-span-3">
            <div className="mb-1.5 flex items-center justify-between text-[11px]">
              <span className="font-medium text-[#6C6582] dark:text-[#9F98B4]">
                مهارت‌های فعال (.md)
              </span>
              <button
                type="button"
                onClick={() => onNavigateView('skills')}
                className="text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
              >
                مدیریت فایل‌های مهارت
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {skills.length === 0 ? (
                <span className="text-[11.5px] text-[#847C99] dark:text-[#8E87A4]">
                  مهارتی ثبت نشده است.
                </span>
              ) : (
                skills.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onToggleSkill(s.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11.5px] font-medium transition-colors ${
                      s.enabled
                        ? 'border-[#C4B5FD] bg-[#F1ECFC] text-[#4C1D95] dark:border-[#6D28D9] dark:bg-[#2C214A] dark:text-[#EDE9FE]'
                        : 'border-[#E2DCED] bg-white text-[#675F7C] hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#1E1A2C] dark:text-[#9E97B3]'
                    }`}
                  >
                    {s.enabled && <Check className="h-3 w-3" />}
                    <span>{s.name}</span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Prompt textarea */}
      <textarea
        ref={textareaRef}
        rows={compact ? 2 : 3}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="متن مقاله، دستور ویرایش یا پرسش علمی خود را بنویسید..."
        aria-label="متن پیام برای تولید یا ویرایش مقاله"
        className="w-full resize-none bg-transparent px-4 pt-3.5 pb-2 text-[14.5px] leading-7 text-[#181523] placeholder:text-[#8E87A3] focus:outline-none dark:text-[#F2EFFA] dark:placeholder:text-[#746D8A]"
      />

      <div className="mx-4 mb-1 text-[11px] text-[#736B88] dark:text-[#B4ADC8]" aria-live="polite">
        {priceQuote?.modelId === effectiveModelId && Date.parse(priceQuote.validUntil) > Date.now()
          ? <>هر میلیون توکن: ورودی {formatPersianNumber(priceQuote.input.totalToman)} تومان (مالیات {formatPersianNumber(priceQuote.input.taxToman)}) · خروجی {formatPersianNumber(priceQuote.output.totalToman)} تومان (مالیات {formatPersianNumber(priceQuote.output.taxToman)})</>
          : <>تعرفه فعلی مدل هنوز تأیید نشده است.</>}
      </div>
      {/* Bottom toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 pb-2.5 pt-1">
        <div className="flex min-w-0 items-center gap-1.5">
          {/* File upload */}
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.xlsx,.xls,.csv,.txt,.md,.rtf,.tex,.json,image/*"
            onChange={(e) => e.target.files && handleFiles(e.target.files)}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label="آپلود فایل (Word, PDF, Excel, تصویر, نوت)"
            title="آپلود فایل (Word، PDF، اکسل، تصویر، نوت)"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C5570] transition-colors hover:bg-[#F1ECFC] hover:text-[#6D28D9] dark:text-[#A9A2BD] dark:hover:bg-[#27213B] dark:hover:text-[#C4B5FD]"
          >
            <Paperclip className="h-4 w-4" />
          </button>

          {/* Article context toggle */}
          <button
            type="button"
            onClick={() => setContextOpen((v) => !v)}
            aria-expanded={contextOpen}
            className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium whitespace-nowrap transition-colors ${
              contextOpen || selectedJournal
                ? 'bg-[#F3EFFD] text-[#5B21B6] dark:bg-[#282042] dark:text-[#DDD6FE]'
                : 'text-[#5C5570] hover:bg-[#F3EFFD] dark:text-[#A9A2BD] dark:hover:bg-[#252036]'
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[140px] truncate">
              {selectedJournal ? selectedJournal.name : 'تنظیمات مقاله'}
            </span>
          </button>

          {/* Compact unboxed active metadata indicator */}
          {enabledSkillsCount > 0 && (
            <button
              type="button"
              onClick={() => setContextOpen((v) => !v)}
              className="hidden items-center gap-1 px-1.5 text-[11.5px] text-[#7A7290] hover:text-[#6D28D9] sm:inline-flex whitespace-nowrap dark:text-[#968FAB]"
            >
              <Sparkles className="h-3 w-3" />
              <span>{enabledSkillsCount} مهارت</span>
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {/* Model switcher dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setModelMenuOpen((v) => !v)}
              aria-haspopup="dialog"
              aria-expanded={modelMenuOpen}
              className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12px] font-medium text-[#4A435F] transition-colors hover:bg-[#F2EEF9] whitespace-nowrap dark:text-[#CFC9E2] dark:hover:bg-[#262138]"
            >
              {isAutoMode && (
                <>
                  <span className="inline-flex items-center gap-1 font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                    <Sparkles className="h-3 w-3" />
                    <span>خودکار</span>
                  </span>
                  <span className="text-[#C7C0D6]" aria-hidden="true">·</span>
                </>
              )}
              <span dir="ltr" className="font-mono text-[12px] font-semibold">
                {selectedModel.name}
              </span>
              <span className="hidden text-[#C7C0D6] sm:inline" aria-hidden="true">·</span>
              <span className="hidden sm:inline-flex">
                <PowerMeter tier={selectedModel.powerTier} rank={selectedModel.powerRank} compact />
              </span>
              <ChevronDown className="h-3.5 w-3.5 opacity-70" />
            </button>

            {modelMenuOpen && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 p-3 backdrop-blur-[1px] sm:p-6"
                onClick={() => setModelMenuOpen(false)}
              >
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-label="جدول انتخاب مدل و سطح هوشمندی"
                  onClick={(e) => e.stopPropagation()}
                  className="flex max-h-[85vh] w-full max-w-[780px] flex-col overflow-hidden rounded-2xl border border-[#E4DFEF] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#1C1829]"
                >
                  <div className="flex items-center justify-between gap-2 border-b border-[#EFEBF7] px-4 py-3 dark:border-[#2B253E]">
                    <div>
                      <h2 className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                        انتخاب مدل و سطح هوشمندی
                      </h2>
                      <p className="mt-0.5 text-[11.5px] text-[#736B88] dark:text-[#9D95B4]">
                        حالت خودکار یا انتخاب دستی بر اساس شدت پردازش و دقت علمی (۰.۵ تا ۴.۰)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setModelMenuOpen(false)}
                      aria-label="بستن جدول مدل‌ها"
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6480] hover:bg-[#F2EEF9] dark:text-[#A69FBB] dark:hover:bg-[#28223C]"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="min-h-0 flex-1 overflow-y-auto">
                    <ModelClassificationTable
                      variant="popover"
                      selectedModelId={isAutoMode ? undefined : selectedModel.id}
                      autoModeActive={isAutoMode}
                      autoRecommendation={autoSelection}
                      disabledModels={disabledModels}
                      maxAllowedPowerRank={maxAllowedPowerRank}
                      onUpgradePlan={
                        onOpenSubscriptions
                          ? () => {
                              setModelMenuOpen(false);
                              onOpenSubscriptions();
                            }
                          : undefined
                      }
                      onSelectAutoMode={() => {
                        onUpdateConfig({ autoModel: true, modelId: autoSelection.modelId });
                        setModelMenuOpen(false);
                      }}
                      onSelectModel={(modelId) => {
                        onUpdateConfig({ modelId, autoModel: false });
                        setModelMenuOpen(false);
                      }}
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Send / Stop button */}
          {isStreaming ? (
            <button
              type="button"
              onClick={onStopStreaming}
              aria-label="توقف تولید پاسخ"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#271F3A] text-white transition-colors hover:bg-black dark:bg-[#EDE9FE] dark:text-[#171522]"
            >
              <Square className="h-3.5 w-3.5 fill-current" />
            </button>
          ) : (
            <button
              type="button"
              disabled={(!input.trim() && attachments.length === 0) || uploading}
              onClick={submit}
              aria-label="ارسال پیام"
              className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#6D28D9] text-white transition-colors hover:bg-[#5B21B6] disabled:bg-[#DDD7EA] disabled:text-[#948CA8] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9] dark:disabled:bg-[#29243B] dark:disabled:text-[#665F7B]"
            >
              <ArrowUp className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // Raw empty canvas (minimal, zero default prompts or preselected journal text)
  if (!chat || chat.messages.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-4 py-8">
        <div className="w-full max-w-[780px]">
          <div className="mb-6 flex flex-col items-center text-center">
            {onOpenSubscriptions && (
              <button
                type="button"
                onClick={onOpenSubscriptions}
                aria-label="مشاهده وضعیت و ارتقای اشتراک"
                className="mb-4 inline-flex items-center gap-1.5 rounded-lg border border-[#E6E1F0] bg-white/75 px-2.5 py-1 text-[11.5px] font-medium text-[#6B6382] transition-colors hover:border-[#C4B5FD] hover:text-[#4C1D95] dark:border-[#2C273F] dark:bg-[#191625]/80 dark:text-[#A49DB8] dark:hover:border-[#6D28D9] dark:hover:text-[#DDD6FE]"
              >
                <span>{effectiveSub.badgeLabel}</span>
                {effectiveSub.isFree && (
                  <>
                    <span aria-hidden="true" className="text-[#C7C0D6] dark:text-[#4A4360]">·</span>
                    <span className="text-[#6D28D9] dark:text-[#C4B5FD]">ارتقا</span>
                  </>
                )}
              </button>
            )}
            <BrandAvatar size="lg" className="mb-4" />
            <h1 className="text-[24px] font-bold tracking-tight text-[#1A1626] sm:text-[28px] dark:text-[#F4F2FA]">
              {BRAND_LOCKUP}
            </h1>
            <p className="mt-1.5 text-[13px] text-[#6B6382] dark:text-[#9D95B4]">
              {BRAND_TAGLINE}
            </p>
          </div>

          {renderComposer(false)}

          {selectedJournal && (
            <div className="mt-5 flex items-center justify-center gap-2 text-[12px] text-[#7A7290] dark:text-[#968FAB]">
              <BookOpen className="h-3.5 w-3.5" />
              <span>{selectedJournal.name}</span>
              {selectedJournal.wordLimit > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>سقف {selectedJournal.wordLimit.toLocaleString('fa-IR')} واژه</span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigateView('journals')}
                className="text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
              >
                تغییر مجله
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      {/* Compact in-thread search toolbar */}
      <div className="flex items-center justify-between gap-2 border-b border-[#EFEBF7] bg-[#FAF9FD]/75 px-4 py-1.5 dark:border-[#231F32] dark:bg-[#13111C]/75">
        {searchOpen ? (
          <div className="flex w-full items-center gap-2">
            <Search className="h-3.5 w-3.5 shrink-0 text-[#7A7290]" />
            <input
              autoFocus
              type="text"
              value={threadQuery}
              onChange={(e) => setThreadQuery(e.target.value)}
              placeholder="جستجو درون این گفت‌وگو..."
              aria-label="جستجو درون پیام‌های گفت‌وگو"
              className="min-w-0 flex-1 bg-transparent text-[12.5px] text-[#1A1626] placeholder:text-[#8E87A3] focus:outline-none dark:text-[#F4F2FA]"
            />
            {normalizedQuery && (
              <span className="shrink-0 text-[11px] font-medium text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                {visibleMessages.length.toLocaleString('fa-IR')} پیام
              </span>
            )}
            <button
              type="button"
              onClick={() => {
                setThreadQuery('');
                setSearchOpen(false);
              }}
              aria-label="بستن جستجوی گفت‌وگو"
              className="rounded-md p-1 text-[#736B88] hover:bg-[#EFEBF7] dark:hover:bg-[#242034]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <>
            <span className="text-[11.5px] text-[#7D7593] tabular-nums dark:text-[#9890AE]">
              {chat.messages.length.toLocaleString('fa-IR')} پیام در این رشته
            </span>
            <div className="flex items-center gap-2">
              {onOpenSubscriptions && (
                <button
                  type="button"
                  onClick={onOpenSubscriptions}
                  aria-label="مشاهده وضعیت و ارتقای اشتراک"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0F0] bg-white/70 px-2.5 py-1 text-[11.5px] font-medium text-[#6B6382] transition-colors hover:border-[#C4B5FD] hover:text-[#4C1D95] dark:border-[#2C273F] dark:bg-[#1A1726] dark:text-[#A49DB8] dark:hover:border-[#6D28D9] dark:hover:text-[#DDD6FE]"
                >
                  <span>{effectiveSub.badgeLabel}</span>
                  {effectiveSub.isFree && (
                    <>
                      <span aria-hidden="true" className="text-[#C7C0D6] dark:text-[#4A4360]">·</span>
                      <span className="text-[#6D28D9] dark:text-[#C4B5FD]">ارتقا</span>
                    </>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => setSearchOpen(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11.5px] font-medium text-[#5B5470] hover:bg-[#EFEBF7] hover:text-[#4C1D95] dark:text-[#ABA4BE] dark:hover:bg-[#231E34]"
              >
                <Search className="h-3.5 w-3.5" />
                <span>جستجو در پیام‌ها</span>
              </button>
            </div>
          </>
        )}
      </div>

      {/* Messages stream */}
      <div className="flex-1 overflow-y-auto px-5 py-6 sm:px-6">
        <div className="mx-auto max-w-[780px] space-y-6">
          {visibleMessages.length === 0 ? (
            <p className="py-10 text-center text-[13px] text-[#78708D] dark:text-[#9D95B4]">
              پیامی مطابق عبارت جستجوشده یافت نشد.
            </p>
          ) : (
            visibleMessages.map((msg) => {
              const realIdx = chat.messages.findIndex((m) => m.id === msg.id);
              const isLastAssistant =
                msg.role === 'assistant' && realIdx === chat.messages.length - 1;
              const modelInfo = msg.modelId ? getModelConfig(msg.modelId) : undefined;

              if (msg.role === 'user') {
                const isEditingThis = editingMsgId === msg.id;
                return (
                  <div key={msg.id} className="group flex flex-col items-start">
                    <div className="w-fit max-w-[88%] rounded-2xl bg-[#EFEBF8] px-4 py-3 text-[14.5px] leading-7 text-[#1B1728] dark:bg-[#231E34] dark:text-[#F1EFF8]">
                      {msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 flex flex-wrap gap-1.5">
                          {msg.attachments.map((att) => (
                            <span
                              key={att.id}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-white/80 px-2 py-0.5 text-[11.5px] text-[#4E4764] dark:bg-[#181524] dark:text-[#C6C0DA]"
                            >
                              <AttachmentIcon kind={att.kind} />
                              <span className="max-w-[180px] truncate">{att.name}</span>
                            </span>
                          ))}
                        </div>
                      )}
                      {isEditingThis ? (
                        <div className="min-w-[260px] space-y-2 sm:min-w-[440px]">
                          <textarea
                            rows={3}
                            autoFocus
                            value={editingText}
                            onChange={(e) => setEditingText(e.target.value)}
                            aria-label="ویرایش پیام کاربر"
                            className="w-full resize-y rounded-xl border border-[#C4B5FD] bg-white px-3 py-2 text-[13.5px] leading-6 text-[#1A1626] focus:outline-none dark:border-[#6D28D9] dark:bg-[#161322] dark:text-[#F4F2FA]"
                          />
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditingMsgId(null)}
                              className="rounded-lg px-2.5 py-1 text-[12px] font-medium text-[#625B77] hover:bg-black/5 dark:text-[#ABA4BE]"
                            >
                              انصراف
                            </button>
                            <button
                              type="button"
                              disabled={!editingText.trim() || isStreaming}
                              onClick={() => {
                                onEditUserMessage?.(msg.id, editingText.trim());
                                setEditingMsgId(null);
                              }}
                              className="rounded-lg bg-[#6D28D9] px-3 py-1 text-[12px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED]"
                            >
                              ذخیره و ارسال مجدد
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="whitespace-pre-wrap">{msg.content}</p>
                      )}
                    </div>
                    {!isEditingThis && !isStreaming && (
                      <div className="mt-1 flex items-center gap-1 text-[11.5px] text-[#7A7290] opacity-75 transition-opacity group-hover:opacity-100 dark:text-[#9890AE]">
                        {onEditUserMessage && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingMsgId(msg.id);
                              setEditingText(msg.content);
                            }}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-[#EFEBF8] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>ویرایش</span>
                          </button>
                        )}
                        {onBranchChat && (
                          <button
                            type="button"
                            onClick={() => onBranchChat(msg.id)}
                            className="inline-flex items-center gap-1 rounded-md px-2 py-0.5 hover:bg-[#EFEBF8] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                          >
                            <GitBranch className="h-3 w-3" />
                            <span>انشعاب</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              }

            return (
              <div key={msg.id} className="group flex items-start gap-3">
                <BrandAvatar size="xs" className="mt-1.5" />
                <div className="min-w-0 flex-1">
                  {msg.error ? (
                    <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[13.5px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="article-prose">
                      {msg.content ? (
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg.content}
                        </ReactMarkdown>
                      ) : (
                        <span className="inline-block text-[13.5px] text-[#7F7796]">
                          در حال نگارش...
                        </span>
                      )}
                    </div>
                  )}

                  {!msg.error && msg.content && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[12px] text-[#746C89] dark:text-[#9890AE]">
                      <button
                        type="button"
                        onClick={() => copyMessage(msg)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[#F1ECFC] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                      >
                        {copiedMsgId === msg.id ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>کپی</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onOpenArtifact(chat.title, msg.content)}
                        className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[#F1ECFC] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                      >
                        <PanelLeftOpen className="h-3.5 w-3.5" />
                        <span>باز کردن در ویرایشگر</span>
                      </button>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setExportMsgId((curr) => (curr === msg.id ? null : msg.id))
                          }
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[#F1ECFC] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                        >
                          <span>خروجی</span>
                          <ChevronDown className="h-3 w-3" />
                        </button>
                        {exportMsgId === msg.id && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              onClick={() => setExportMsgId(null)}
                            />
                            <div className="absolute bottom-8 right-0 z-20 w-44 overflow-hidden rounded-xl border border-[#E4DFEF] bg-white py-1 shadow-lg dark:border-[#302A45] dark:bg-[#1C1829]">
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMsgId(null);
                                  void exportToDocx(msg.content, chat.title, {
                                    journalName: selectedJournal?.name,
                                    articleType: selectedArticleType?.name,
                                    citationStyle: selectedJournal?.citationStyle,
                                  });
                                }}
                                className="block w-full px-3 py-1.5 text-right text-[12.5px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                              >
                                Word (.docx)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMsgId(null);
                                  onPrintPdf(chat.title, msg.content);
                                }}
                                className="block w-full px-3 py-1.5 text-right text-[12.5px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                              >
                                PDF (چاپ استاندارد)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMsgId(null);
                                  exportToMarkdown(msg.content, chat.title);
                                }}
                                className="block w-full px-3 py-1.5 text-right text-[12.5px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                              >
                                Markdown (.md)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMsgId(null);
                                  exportToHtml(msg.content, chat.title, {
                                    journalName: selectedJournal?.name,
                                    articleType: selectedArticleType?.name,
                                  });
                                }}
                                className="block w-full px-3 py-1.5 text-right text-[12.5px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                              >
                                HTML (.html)
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setExportMsgId(null);
                                  exportToText(msg.content, chat.title);
                                }}
                                className="block w-full px-3 py-1.5 text-right text-[12.5px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                              >
                                متن ساده (.txt)
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {isLastAssistant && !isStreaming && (
                        <button
                          type="button"
                          onClick={onRegenerateLast}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[#F1ECFC] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                        >
                          <RefreshCw className="h-3 w-3" />
                          <span>تولید مجدد</span>
                        </button>
                      )}

                      {onBranchChat && !isStreaming && (
                        <button
                          type="button"
                          onClick={() => onBranchChat(msg.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 hover:bg-[#F1ECFC] hover:text-[#5B21B6] dark:hover:bg-[#241E38] dark:hover:text-[#DDD6FE]"
                        >
                          <GitBranch className="h-3 w-3" />
                          <span>انشعاب</span>
                        </button>
                      )}

                      {modelInfo && (
                        <span className="mr-auto inline-flex items-center gap-1.5 text-[11px] text-[#928AA8] dark:text-[#7F7896]">
                          <span dir="ltr" className="font-mono">{modelInfo.name}</span>
                          <span aria-hidden="true">·</span>
                          <span>{modelInfo.powerTier}</span>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {/* Pinned bottom composer */}
      <div className="border-t border-[#ECE7F4]/80 bg-[#FAF9FD]/90 px-4 pt-3 pb-4 backdrop-blur dark:border-[#242033] dark:bg-[#111018]/90">
        {renderComposer(true)}
      </div>
    </div>
  );
}
