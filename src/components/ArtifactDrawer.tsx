import type { EvaluationSettings } from '../utils/evaluationConfig';
import { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Download,
  FileCode2,
  FileText,
  GitCompareArrows,
  History,
  Loader2,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { ArticleSnapshot, ArticleTypeProfile, JournalProfile } from '../types';
import { checkJournalCompliance, countWords, formatPersianNumber } from '../utils/articleLogic';
import {
  assembleMarkdownSections,
  parseMarkdownSections,
  type ManuscriptSection,
} from '../utils/citationTools';
import { authHeaders } from '../utils/authSession';
import {
  exportToDocx,
  exportToHtml,
  exportToLatex,
  exportToMarkdown,
  exportToText,
} from '../utils/exportArticle';
import { AnalysisToolsView } from './AnalysisToolsView';
import { DiffPreviewModal } from './DiffPreviewModal';

interface ArtifactDrawerProps {
  evalSettings: EvaluationSettings;
  updateEvalSettings: (next: EvaluationSettings) => void;
  open: boolean;
  title: string;
  content: string;
  onChangeTitle: (title: string) => void;
  onChangeContent: (content: string) => void;
  onClose: () => void;
  onPrintPdf: (title: string, content: string) => void;
  journal?: JournalProfile;
  journals: JournalProfile[];
  articleType?: ArticleTypeProfile;
  snapshots?: ArticleSnapshot[];
  onSaveSnapshot?: (label: string, content: string) => void;
  onRestoreSnapshot?: (snapshot: ArticleSnapshot) => void;
  onDeleteSnapshot?: (snapshotId: string) => void;
  onUsageChanged?: () => void;
}

export function ArtifactDrawer({
  evalSettings,
  updateEvalSettings,
  open,
  title,
  content,
  onChangeTitle,
  onChangeContent,
  onClose,
  onPrintPdf,
  journal,
  journals,
  articleType,
  snapshots = [],
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onUsageChanged,
}: ArtifactDrawerProps) {
  const [tab, setTab] = useState<'preview' | 'edit' | 'sections' | 'snapshots' | 'citations'>('preview');
  const [copied, setCopied] = useState(false);
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [snapshotLabel, setSnapshotLabel] = useState('');
  const [compareSnap, setCompareSnap] = useState<ArticleSnapshot | null>(null);
  const [newSectionHeading, setNewSectionHeading] = useState('');
  const [generatingSecId, setGeneratingSecId] = useState<string | null>(null);
  const [sectionError, setSectionError] = useState<string | null>(null);

  const compliance = useMemo(
    () => checkJournalCompliance(content, journal),
    [content, journal],
  );

  const sections = useMemo(
    () => parseMarkdownSections(content, journal?.sections),
    [content, journal?.sections],
  );

  if (!open) return null;

  const commitSections = (next: ManuscriptSection[]) => {
    onChangeContent(assembleMarkdownSections(next));
  };

  const handleMoveSection = (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    commitSections(next);
  };

  const handleAddSection = () => {
    const heading = newSectionHeading.trim() || 'بخش جدید';
    commitSections([
      ...sections,
      { id: `sec-${Date.now()}`, heading, body: '' },
    ]);
    setNewSectionHeading('');
  };

  const handleGenerateSection = async (sec: ManuscriptSection, index: number) => {
    setGeneratingSecId(sec.id);
    setSectionError(null);
    try {
      const res = await fetch('/api/article/assist', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          mode: 'write_section',
          sectionHeading: sec.heading,
          journalName: journal?.name || '',
          text: content.slice(0, 12000),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        result?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'خطا در تولید متن بخش با AI.');
      }
      if (data.result) {
        const cleaned = data.result.replace(/^#{1,3}\s+[^\n]+\n+/, '').trim();
        const next = sections.map((item, i) =>
          i === index ? { ...item, body: cleaned } : item,
        );
        commitSections(next);
      }
      onUsageChanged?.();
    } catch (err) {
      setSectionError(err instanceof Error ? err.message : 'تولید بخش ناموفق بود.');
    } finally {
      setGeneratingSecId(null);
    }
  };

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleExport = async (format: 'docx' | 'pdf' | 'md' | 'html' | 'txt' | 'tex') => {
    setExportMenuOpen(false);
    const meta = {
      journalName: journal?.name,
      articleType: articleType?.name,
      citationStyle: journal?.citationStyle,
    };
    if (format === 'docx') {
      setExportBusy(true);
      try {
        await exportToDocx(content, title || 'مقاله', meta);
      } finally {
        setExportBusy(false);
      }
    } else if (format === 'pdf') {
      onPrintPdf(title || 'مقاله', content);
    } else if (format === 'md') {
      exportToMarkdown(content, title || 'article');
    } else if (format === 'html') {
      exportToHtml(content, title || 'مقاله', meta);
    } else if (format === 'txt') {
      exportToText(content, title || 'article');
    } else if (format === 'tex') {
      exportToLatex(content, title || 'article');
    }
  };

  const pct =
    compliance.wordLimit > 0
      ? Math.min(100, Math.round((compliance.wordCount / compliance.wordLimit) * 100))
      : 0;

  return (
    <section
      aria-label="پیش‌نمایش و خروجی مقاله"
      className="fixed inset-0 z-40 flex flex-col border-r border-[#E6E2F0] bg-white lg:static lg:h-full lg:w-[46%] lg:min-w-[400px] lg:max-w-[660px] dark:border-[#272336] dark:bg-[#14121D]"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-[#EAE6F3] px-4 py-3 dark:border-[#252134]">
        <input
          type="text"
          value={title}
          onChange={(e) => onChangeTitle(e.target.value)}
          aria-label="عنوان سند مقاله"
          placeholder="عنوان مقاله..."
          className="min-w-0 flex-1 bg-transparent text-[14.5px] font-semibold text-[#181523] focus:outline-none dark:text-[#F1EFF8]"
        />
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="flex items-center overflow-x-auto rounded-lg bg-[#F3EFFB] p-0.5 dark:bg-[#221E32]">
            {(
              [
                { id: 'preview', label: 'پیش‌نمایش' },
                { id: 'edit', label: 'ویرایش' },
                { id: 'sections', label: 'بخش‌ها' },
                { id: 'snapshots', label: 'نسخه‌ها' },
                { id: 'citations', label: 'ارزیابی' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-md px-2 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                  tab === item.id
                    ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#31294B] dark:text-[#EDE9FE]'
                    : 'text-[#625B77] hover:text-[#1D192B] dark:text-[#A49DB8]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleCopy}
            aria-label="کپی متن مقاله"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#E5E0F0] text-[#564F6B] hover:border-[#C4B5FD] hover:text-[#6D28D9] dark:border-[#2C273F] dark:text-[#ABA4BE]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
          </button>

          <div className="relative">
            <button
              type="button"
              disabled={exportBusy}
              onClick={() => setExportMenuOpen((v) => !v)}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-[#6D28D9] px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] disabled:opacity-60 whitespace-nowrap dark:bg-[#7C3AED]"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exportBusy ? 'در حال ساخت...' : 'خروجی'}</span>
            </button>

            {exportMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-10"
                  onClick={() => setExportMenuOpen(false)}
                />
                <div className="absolute top-10 left-0 z-20 w-48 overflow-hidden rounded-xl border border-[#E4DFEF] bg-white py-1 shadow-xl dark:border-[#2E2942] dark:bg-[#1D1A2A]">
                  <button
                    type="button"
                    onClick={() => handleExport('docx')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <FileText className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>فایل Word (.docx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('pdf')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <Printer className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>فایل PDF (چاپ استاندارد)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('md')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <FileCode2 className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>Markdown (.md)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('html')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <FileText className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>سند وب / Word (.html)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('tex')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <FileCode2 className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>LaTeX (.tex)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExport('txt')}
                    className="flex w-full items-center gap-2.5 px-3.5 py-2 text-right text-[13px] text-[#221D32] hover:bg-[#F5F1FD] dark:text-[#ECEAF5] dark:hover:bg-[#29233D]"
                  >
                    <FileText className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
                    <span>متن ساده (.txt)</span>
                  </button>
                </div>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن پیش‌نمایش مقاله"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6480] hover:bg-[#F2EEF9] dark:text-[#9D96B2] dark:hover:bg-[#242033]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Journal compliance bar */}
      <div className="border-b border-[#EAE6F3] bg-[#FAF8FE] px-4 py-2.5 dark:border-[#252134] dark:bg-[#191625]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[12px]">
          <div className="flex items-center gap-2 text-[#524B68] tabular-nums dark:text-[#BEB7D4]">
            <span>{formatPersianNumber(compliance.wordCount)} واژه</span>
            <span aria-hidden="true">·</span>
            <span>{formatPersianNumber(compliance.charCount)} نویسه</span>
            {journal && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  سقف {journal.name}: {formatPersianNumber(journal.wordLimit)}
                </span>
              </>
            )}
          </div>
          {compliance.isOverWordLimit && (
            <span className="font-medium text-rose-600 dark:text-rose-400">
              بیش از سقف مجاز مجله
            </span>
          )}
        </div>
        {journal && (
          <>
            <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#EBE6F6] dark:bg-[#2B2540]">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  compliance.isOverWordLimit ? 'bg-rose-500' : 'bg-[#6D28D9] dark:bg-[#8B5CF6]'
                }`}
                style={{ width: `${pct}%` }}
              />
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px]">
              {journal.sections.map((sec) => {
                const covered = compliance.coveredSections.includes(sec);
                return (
                  <span
                    key={sec}
                    className={`inline-flex items-center gap-1 ${
                      covered
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-[#847C99] dark:text-[#8E87A4]'
                    }`}
                  >
                    {covered ? (
                      <CheckCircle2 className="h-3 w-3 shrink-0" />
                    ) : (
                      <Circle className="h-3 w-3 shrink-0" />
                    )}
                    <span>{sec}</span>
                  </span>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Editor, Preview, Sections Builder, Snapshots, or Citation Validator body */}
      <div className="flex-1 overflow-y-auto px-5 py-5">
        {tab === 'preview' ? (
          <article className="article-prose mx-auto max-w-[72ch]">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          </article>
        ) : tab === 'edit' ? (
          <textarea
            value={content}
            onChange={(e) => onChangeContent(e.target.value)}
            aria-label="ویرایشگر متن Markdown مقاله"
            className="h-full min-h-[420px] w-full resize-none bg-transparent text-[14px] leading-8 text-[#1C1829] focus:outline-none dark:text-[#EDEAF6]"
            placeholder="متن مقاله در قالب Markdown..."
          />
        ) : tab === 'sections' ? (
          <div className="space-y-3.5">
            {sectionError && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-[12.5px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
                {sectionError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                value={newSectionHeading}
                onChange={(e) => setNewSectionHeading(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSection();
                  }
                }}
                placeholder="عنوان بخش جدید (مثلاً محدودیت‌های پژوهش)..."
                className="min-w-0 flex-1 rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-3 py-2 text-[12.5px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#1E1A2C] dark:text-[#ECEAF5]"
              />
              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex h-[38px] items-center gap-1 rounded-xl bg-[#6D28D9] px-3.5 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] whitespace-nowrap dark:bg-[#7C3AED]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>افزودن بخش</span>
              </button>
            </div>

            {sections.map((sec, idx) => (
              <div
                key={sec.id}
                className="rounded-2xl border border-[#E5E0F0] bg-[#FCFBFE] p-3.5 dark:border-[#2C273F] dark:bg-[#181524]"
              >
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <input
                    type="text"
                    value={sec.heading}
                    onChange={(e) => {
                      const next = sections.map((s, i) =>
                        i === idx ? { ...s, heading: e.target.value } : s,
                      );
                      commitSections(next);
                    }}
                    aria-label={`عنوان بخش ${idx + 1}`}
                    className="min-w-[140px] flex-1 bg-transparent text-[13.5px] font-bold text-[#1A1626] focus:outline-none dark:text-[#F4F2FA]"
                  />
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={generatingSecId !== null}
                      onClick={() => void handleGenerateSection(sec, idx)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C4B5FD] bg-[#F3EFFD] px-2 py-1 text-[11px] font-semibold text-[#5B21B6] hover:bg-[#E9E2FB] disabled:opacity-45 dark:border-[#6D28D9]/50 dark:bg-[#2A2044] dark:text-[#DDD6FE]"
                    >
                      {generatingSecId === sec.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      <span>نگارش با AI</span>
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSection(idx, -1)}
                      aria-label={`انتقال «${sec.heading}» به بالا`}
                      className="rounded-lg p-1 text-[#6C6582] hover:bg-[#EFEBF7] disabled:opacity-35 dark:hover:bg-[#262138]"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sections.length - 1}
                      onClick={() => handleMoveSection(idx, 1)}
                      aria-label={`انتقال «${sec.heading}» به پایین`}
                      className="rounded-lg p-1 text-[#6C6582] hover:bg-[#EFEBF7] disabled:opacity-35 dark:hover:bg-[#262138]"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        commitSections(sections.filter((_, i) => i !== idx));
                      }}
                      aria-label={`حذف بخش «${sec.heading}»`}
                      className="rounded-lg p-1 text-[#6C6582] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={sec.body}
                  onChange={(e) => {
                    const next = sections.map((s, i) =>
                      i === idx ? { ...s, body: e.target.value } : s,
                    );
                    commitSections(next);
                  }}
                  placeholder={`متن بخش «${sec.heading}»...`}
                  className="w-full resize-y rounded-xl border border-[#ECE7F4] bg-white px-3 py-2 text-[13px] leading-7 text-[#1C1829] focus:border-[#7C3AED] focus:outline-none dark:border-[#2A253C] dark:bg-[#14121D] dark:text-[#EDEAF6]"
                />
                <div className="mt-1 text-left text-[11px] text-[#7D7593] tabular-nums">
                  {formatPersianNumber(countWords(sec.body))} واژه
                </div>
              </div>
            ))}
          </div>
        ) : tab === 'snapshots' ? (
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!content.trim() || !onSaveSnapshot) return;
                const label =
                  snapshotLabel.trim() ||
                  `نسخه ${formatPersianNumber(snapshots.length + 1)}`;
                onSaveSnapshot(label, content);
                setSnapshotLabel('');
              }}
              className="flex flex-wrap items-center gap-2 rounded-2xl border border-[#E5E0F0] bg-[#FAF8FE] p-3.5 dark:border-[#2C273F] dark:bg-[#181524]"
            >
              <input
                type="text"
                value={snapshotLabel}
                onChange={(e) => setSnapshotLabel(e.target.value)}
                placeholder="نام نسخه (مثلاً پیش‌نویس نهایی پیش از داوری)..."
                className="min-w-[180px] flex-1 rounded-xl border border-[#DCD6EA] bg-white px-3 py-2 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1F1B2E] dark:text-[#F4F2FA]"
              />
              <button
                type="submit"
                disabled={!content.trim() || !onSaveSnapshot}
                className="inline-flex h-[38px] items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-45 dark:bg-[#7C3AED]"
              >
                <Save className="h-3.5 w-3.5" />
                <span>ثبت نسخه جدید</span>
              </button>
            </form>

            {snapshots.length === 0 ? (
              <div className="rounded-2xl border border-[#E6E1F0] bg-white px-5 py-10 text-center text-[13px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#181524] dark:text-[#9D95B4]">
                <History className="mx-auto mb-2 h-5 w-5 opacity-70" />
                <p>هنوز نسخه‌ای برای این گفت‌وگو ذخیره نشده است.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#EFEBF7] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#181524]">
                {snapshots.map((snap) => {
                  const currentWords = countWords(content);
                  const delta = currentWords - snap.wordCount;
                  return (
                    <div
                      key={snap.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[13px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                          {snap.label}
                        </div>
                        <div className="mt-0.5 text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                          {new Date(snap.createdAt).toLocaleString('fa-IR')} ·{' '}
                          {formatPersianNumber(snap.wordCount)} واژه ·{' '}
                          <span
                            className={
                              delta === 0
                                ? ''
                                : delta > 0
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-amber-700 dark:text-amber-400'
                            }
                          >
                            {delta === 0
                              ? 'هم‌اندازه نسخه فعلی'
                              : `${delta > 0 ? '+' : ''}${formatPersianNumber(delta)} واژه نسبت به این نسخه`}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setCompareSnap(snap)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCD6EA] px-2.5 py-1 text-[11.5px] font-medium text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#322C47] dark:text-[#CFC9E2]"
                        >
                          <GitCompareArrows className="h-3 w-3" />
                          <span>مقایسه</span>
                        </button>
                        {onRestoreSnapshot && (
                          <button
                            type="button"
                            onClick={() => onRestoreSnapshot(snap)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#F3EFFD] px-2.5 py-1 text-[11.5px] font-semibold text-[#5B21B6] hover:bg-[#E9E2FB] dark:bg-[#2A2044] dark:text-[#DDD6FE]"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>بازیابی</span>
                          </button>
                        )}
                        {onDeleteSnapshot && (
                          <button
                            type="button"
                            onClick={() => onDeleteSnapshot(snap.id)}
                            aria-label={`حذف نسخه «${snap.label}»`}
                            className="rounded-lg p-1 text-[#736B88] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <AnalysisToolsView
            evalSettings={evalSettings}
            updateEvalSettings={updateEvalSettings}
            mode="compact"
            controlledText={content}
            onApplyFixedText={onChangeContent}
            activeJournal={journal}
            journals={journals}
            onUsageChanged={onUsageChanged}
          />
        )}
      </div>

      <DiffPreviewModal
        open={compareSnap !== null}
        title={compareSnap ? `مقایسه با نسخه «${compareSnap.label}»` : ''}
        subtitle="سمت قبل: نسخه ذخیره‌شده | نسخه پیشنهادی: متن فعلی"
        originalText={compareSnap?.content || ''}
        revisedText={content}
        applyLabel="بازیابی نسخه ذخیره‌شده"
        onApply={
          compareSnap && onRestoreSnapshot
            ? () => onRestoreSnapshot(compareSnap)
            : undefined
        }
        onClose={() => setCompareSnap(null)}
      />
    </section>
  );
}
