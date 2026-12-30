import { useMemo, useState } from 'react';
import { Check, Copy, X } from 'lucide-react';
import { computeLineDiff } from '../utils/citationTools';

interface DiffPreviewModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  originalText: string;
  revisedText: string;
  applyLabel?: string;
  onApply?: (revised: string) => void;
  onClose: () => void;
}

export function DiffPreviewModal({
  open,
  title,
  subtitle,
  originalText,
  revisedText,
  applyLabel = 'اعمال تغییرات',
  onApply,
  onClose,
}: DiffPreviewModalProps) {
  const [viewMode, setViewMode] = useState<'diff' | 'side'>('diff');
  const [copied, setCopied] = useState(false);

  const lines = useMemo(
    () => (open ? computeLineDiff(originalText, revisedText) : []),
    [open, originalText, revisedText],
  );

  const stats = useMemo(() => {
    let added = 0;
    let removed = 0;
    for (const l of lines) {
      if (l.type === 'added') added += 1;
      if (l.type === 'removed') removed += 1;
    }
    return { added, removed };
  }, [lines]);

  if (!open) return null;

  const isLtr =
    !/[\u0600-\u06FF]/.test(revisedText || originalText) &&
    Boolean((revisedText || originalText).trim());

  const handleCopy = async () => {
    await navigator.clipboard.writeText(revisedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[88vh] w-full max-w-[980px] flex-col overflow-hidden rounded-2xl border border-[#E4DFEF] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#171422]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE7F4] px-5 py-3.5 dark:border-[#28233A]">
          <div className="min-w-0">
            <h2 className="truncate text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              {title}
            </h2>
            <p className="mt-0.5 text-[12px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
              {subtitle || 'مقایسه نسخه فعلی و نسخه پیشنهادی پیش از اعمال'} ·{' '}
              <span className="text-emerald-700 dark:text-emerald-400">
                +{stats.added.toLocaleString('fa-IR')} خط
              </span>{' '}
              /{' '}
              <span className="text-rose-700 dark:text-rose-400">
                -{stats.removed.toLocaleString('fa-IR')} خط
              </span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg bg-[#EFEBF7] p-0.5 text-[11.5px] font-medium dark:bg-[#231E34]">
              <button
                type="button"
                onClick={() => setViewMode('diff')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  viewMode === 'diff'
                    ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#31294B] dark:text-[#EDE9FE]'
                    : 'text-[#625B77] dark:text-[#A49DB8]'
                }`}
              >
                نمایش یکپارچه
              </button>
              <button
                type="button"
                onClick={() => setViewMode('side')}
                className={`rounded-md px-2.5 py-1 transition-colors ${
                  viewMode === 'side'
                    ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#31294B] dark:text-[#EDE9FE]'
                    : 'text-[#625B77] dark:text-[#A49DB8]'
                }`}
              >
                کنار هم
              </button>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#DCD6EA] px-2.5 text-[12px] font-medium text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#322C47] dark:text-[#CFC9E2]"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>کپی نسخه جدید</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن مقایسه"
              className="flex h-8 w-8 items-center justify-center rounded-lg text-[#6B6480] hover:bg-[#F2EEF9] dark:hover:bg-[#28223C]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div
          dir={isLtr ? 'ltr' : 'rtl'}
          className="min-h-0 flex-1 overflow-y-auto p-4 text-[13px] leading-6"
        >
          {viewMode === 'diff' ? (
            <div className="divide-y divide-[#F3EFFA] overflow-hidden rounded-xl border border-[#E5E0F0] dark:divide-[#242034] dark:border-[#2C273F]">
              {lines.map((line, i) => (
                <div
                  key={i}
                  className={`flex gap-2 px-3 py-1 whitespace-pre-wrap ${
                    line.type === 'added'
                      ? 'bg-emerald-50/90 text-emerald-950 dark:bg-emerald-950/35 dark:text-emerald-200'
                      : line.type === 'removed'
                        ? 'bg-rose-50/90 text-rose-950 line-through decoration-rose-400/70 dark:bg-rose-950/35 dark:text-rose-200'
                        : 'bg-white text-[#2C263F] dark:bg-[#191625] dark:text-[#DCD6EE]'
                  }`}
                >
                  <span className="w-4 shrink-0 select-none font-mono text-[11px] opacity-60">
                    {line.type === 'added' ? '+' : line.type === 'removed' ? '-' : ' '}
                  </span>
                  <span className="min-w-0 flex-1">{line.text || ' '}</span>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="overflow-hidden rounded-xl border border-rose-200/80 bg-rose-50/30 dark:border-rose-900/50 dark:bg-rose-950/15">
                <div className="border-b border-rose-200/70 px-3 py-2 text-[12px] font-semibold text-rose-800 dark:border-rose-900/40 dark:text-rose-300">
                  نسخه فعلی
                </div>
                <pre className="whitespace-pre-wrap p-3 font-sans text-[12.5px] leading-6 text-[#2C263F] dark:text-[#DCD6EE]">
                  {originalText || '(خالی)'}
                </pre>
              </div>
              <div className="overflow-hidden rounded-xl border border-emerald-200/80 bg-emerald-50/30 dark:border-emerald-900/50 dark:bg-emerald-950/15">
                <div className="border-b border-emerald-200/70 px-3 py-2 text-[12px] font-semibold text-emerald-800 dark:border-emerald-900/40 dark:text-emerald-300">
                  نسخه پیشنهادی
                </div>
                <pre className="whitespace-pre-wrap p-3 font-sans text-[12.5px] leading-6 text-[#2C263F] dark:text-[#DCD6EE]">
                  {revisedText || '(خالی)'}
                </pre>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#ECE7F4] bg-[#FAF8FE] px-5 py-3 dark:border-[#28233A] dark:bg-[#14121D]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#DCD6EA] bg-white px-4 py-2 text-[12.5px] font-medium text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#1D192B] dark:text-[#CFC9E2]"
          >
            انصراف
          </button>
          {onApply && (
            <button
              type="button"
              onClick={() => {
                onApply(revisedText);
                onClose();
              }}
              className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
            >
              {applyLabel}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
