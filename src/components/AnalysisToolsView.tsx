import { useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  AlertTriangle,
  BarChart2,
  Check,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Copy,
  FileSearch,
  FileText,
  Gauge,
  LayoutList,
  Loader2,
  Quote,
  Scale,
  ShieldCheck,
  Sliders,
  Sparkles,
  SpellCheck,
  Upload,
  Wand2,
  X,
  XCircle,
} from 'lucide-react';
import type { JournalProfile } from '../types';
import { checkJournalCompliance, formatPersianNumber } from '../utils/articleLogic';
import {
  analyzeAbstractAndKeywords,
  analyzeClaimsAndPlaceholders,
  analyzePersianOrthography,
  analyzeReadabilityAndTone,
  analyzeWordStatsAndRepetition,
  autoFixPersianOrthography,
  evaluateSubmissionChecklist,
} from '../utils/articleAnalyzers';
import { authHeaders } from '../utils/authSession';
import type { CitationStyle } from '../utils/citationValidator';
import {
  RESEARCH_SCOPES,
  STRICTNESS_LEVELS,
  applyScopeAndStrictnessPreset,
  countActiveCriteria,
  estimateStrictnessScoreDelta,
  getReportingGuidelineConfig,
  getResearchScopeConfig,
  getStrictnessConfig,
  loadEvaluationSettings,
  saveEvaluationSettings,
  summarizeEvaluationPromptContext,
  type EvaluationSettings,
  type ResearchScopeType,
} from '../utils/evaluationConfig';
import { CitationEvaluatorPanel } from './CitationEvaluatorPanel';
import { DiffPreviewModal } from './DiffPreviewModal';
import { EvaluationSettingsModal } from './EvaluationSettingsModal';

export type AnalysisToolId =
  | 'citations'
  | 'structure'
  | 'readability'
  | 'abstract'
  | 'stats'
  | 'claims'
  | 'orthography'
  | 'checklist';

const TOOL_TABS: Array<{
  id: AnalysisToolId;
  label: string;
  shortLabel: string;
  icon: typeof Quote;
}> = [
  { id: 'citations', label: 'ارزیاب منابع و DOI', shortLabel: 'منابع', icon: Quote },
  { id: 'structure', label: 'ساختار و انطباق مجله', shortLabel: 'ساختار', icon: LayoutList },
  { id: 'readability', label: 'خوانایی و سبک علمی', shortLabel: 'سبک', icon: Gauge },
  { id: 'abstract', label: 'چکیده و کلیدواژه‌ها', shortLabel: 'چکیده', icon: FileSearch },
  { id: 'stats', label: 'آمار واژگان و تکرار', shortLabel: 'آمار', icon: BarChart2 },
  { id: 'claims', label: 'ممیزی ادعاها و اعداد', shortLabel: 'ادعاها', icon: Scale },
  { id: 'orthography', label: 'ویراستاری و نگارش فارسی', shortLabel: 'نگارش', icon: SpellCheck },
  { id: 'checklist', label: 'چک‌لیست تخصصی داوری', shortLabel: 'داوری', icon: ClipboardCheck },
];

const CHECKLIST_GROUP_LABELS: Record<'core' | 'scope' | 'guideline' | 'quality', string> = {
  core: 'معیارهای پایه ساختار و ارسال',
  scope: 'معیارهای تخصصی نوع پژوهش',
  guideline: 'الزامات استاندارد گزارش‌دهی',
  quality: 'شاخص‌های کیفی و سطح سخت‌گیری',
};

function detectCitationStyle(citationStyleText?: string): CitationStyle {
  const s = (citationStyleText || '').toLowerCase();
  if (s.includes('ieee')) return 'ieee';
  if (s.includes('vancouver') || s.includes('ama')) return 'vancouver';
  if (s.includes('chicago')) return 'chicago';
  if (s.includes('harvard')) return 'harvard';
  return 'apa';
}

interface AnalysisToolsViewProps {
  mode: 'full' | 'compact';
  controlledText?: string;
  onApplyFixedText?: (fixed: string) => void;
  activeJournal?: JournalProfile;
  journals: JournalProfile[];
  onPullFromActiveDraft?: () => string;
  onUsageChanged?: () => void;
  initialTool?: AnalysisToolId;
}

export function AnalysisToolsView({
  mode,
  controlledText,
  onApplyFixedText,
  activeJournal,
  journals,
  onPullFromActiveDraft,
  onUsageChanged,
  initialTool = 'citations',
}: AnalysisToolsViewProps) {
  const isCompact = mode === 'compact';
  const [tool, setTool] = useState<AnalysisToolId>(initialTool);
  const [internalText, setInternalText] = useState('');
  const [selectedJournalId, setSelectedJournalId] = useState<string>(
    activeJournal?.id || journals[0]?.id || '',
  );
  const [evalSettings, setEvalSettings] = useState<EvaluationSettings>(() =>
    loadEvaluationSettings(),
  );
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const [fixedNotice, setFixedNotice] = useState(false);
  const [copiedFixed, setCopiedFixed] = useState(false);
  const [aiBusyMode, setAiBusyMode] = useState<'fix_issues' | 'peer_review' | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [diffPayload, setDiffPayload] = useState<{ open: boolean; revised: string }>({
    open: false,
    revised: '',
  });
  const [peerReviewReport, setPeerReviewReport] = useState<string | null>(null);
  const [copiedReview, setCopiedReview] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const text = controlledText !== undefined ? controlledText : internalText;
  const setText = (next: string) => {
    if (onApplyFixedText && controlledText !== undefined) {
      onApplyFixedText(next);
    } else {
      setInternalText(next);
    }
  };

  const updateEvalSettings = (next: EvaluationSettings) => {
    setEvalSettings(next);
    saveEvaluationSettings(next);
  };

  const activeScope = useMemo(
    () => getResearchScopeConfig(evalSettings.researchScope),
    [evalSettings.researchScope],
  );
  const activeStrictness = useMemo(
    () => getStrictnessConfig(evalSettings.strictnessLevel),
    [evalSettings.strictnessLevel],
  );
  const activeGuideline = useMemo(
    () => getReportingGuidelineConfig(evalSettings.reportingGuideline),
    [evalSettings.reportingGuideline],
  );
  const activeCriteriaCount = useMemo(
    () => countActiveCriteria(evalSettings.criteria),
    [evalSettings.criteria],
  );
  const rigorIndex = useMemo(
    () => estimateStrictnessScoreDelta(evalSettings),
    [evalSettings],
  );

  const targetJournal = useMemo(
    () =>
      isCompact
        ? activeJournal
        : journals.find((j) => j.id === selectedJournalId) || activeJournal || journals[0],
    [isCompact, activeJournal, journals, selectedJournalId],
  );

  const effectiveAbstractLimit = evalSettings.hasCustomThresholds
    ? evalSettings.thresholds.abstractMaxWords
    : targetJournal?.abstractWordLimit || evalSettings.thresholds.abstractMaxWords;

  const compliance = useMemo(
    () => checkJournalCompliance(text, targetJournal),
    [text, targetJournal],
  );

  const readability = useMemo(
    () =>
      analyzeReadabilityAndTone(text, {
        maxWordsPerSentence: evalSettings.thresholds.maxWordsPerSentence,
        informalPenaltyPerHit: activeStrictness.informalPenaltyPerHit,
        lengthPenaltyScale: activeStrictness.lengthPenaltyScale,
        minHedgingCount: evalSettings.thresholds.minHedgingCount,
        maxInformalHits: evalSettings.thresholds.maxInformalHits,
      }),
    [text, evalSettings, activeStrictness],
  );

  const abstractReport = useMemo(
    () =>
      analyzeAbstractAndKeywords(text, effectiveAbstractLimit, {
        minKeywords: evalSettings.thresholds.minKeywords,
        maxKeywords: evalSettings.thresholds.maxKeywords,
        strictStructured: activeStrictness.strictStructuredAbstract,
      }),
    [text, effectiveAbstractLimit, evalSettings, activeStrictness],
  );

  const stats = useMemo(() => analyzeWordStatsAndRepetition(text), [text]);

  const claims = useMemo(
    () =>
      analyzeClaimsAndPlaceholders(text, {
        maxAbsoluteClaims: evalSettings.thresholds.maxAbsoluteClaims,
        requireStats: evalSettings.criteria.checkStatistics,
      }),
    [text, evalSettings],
  );

  const orthography = useMemo(
    () =>
      analyzePersianOrthography(text, {
        digitStyle: evalSettings.digitStyle,
        checkDigits: evalSettings.criteria.checkMixedDigits,
      }),
    [text, evalSettings.digitStyle, evalSettings.criteria.checkMixedDigits],
  );

  const checklist = useMemo(
    () => evaluateSubmissionChecklist(text, targetJournal, evalSettings),
    [text, targetJournal, evalSettings],
  );

  const groupedChecklist = useMemo(() => {
    const groups: Array<'core' | 'scope' | 'guideline' | 'quality'> = [
      'core',
      'scope',
      'guideline',
      'quality',
    ];
    return groups
      .map((group) => ({
        group,
        title: CHECKLIST_GROUP_LABELS[group],
        items: checklist.items.filter((i) => i.group === group),
      }))
      .filter((g) => g.items.length > 0);
  }, [checklist.items]);

  const handleLoadFile = async (files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    const content = await file.text();
    setText(content);
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleApplyOrthographyFix = () => {
    const fixed = autoFixPersianOrthography(text);
    setText(fixed);
    setFixedNotice(true);
    setTimeout(() => setFixedNotice(false), 2000);
  };

  const handleCopyFixed = async () => {
    const fixed = autoFixPersianOrthography(text);
    await navigator.clipboard.writeText(fixed);
    setCopiedFixed(true);
    setTimeout(() => setCopiedFixed(false), 1800);
  };

  const handleRunAiAssist = async (assistMode: 'fix_issues' | 'peer_review') => {
    if (!text.trim()) return;
    setAiBusyMode(assistMode);
    setAiError(null);
    try {
      const res = await fetch('/api/article/assist', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          mode: assistMode,
          text,
          journalName: targetJournal?.name || '',
          style: activeScope.recommendedCitationStyle,
          evaluationContext: summarizeEvaluationPromptContext(evalSettings),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        result?: string;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'خطا در اجرای دستیار هوش مصنوعی.');
      }
      if (assistMode === 'fix_issues' && data.result) {
        setDiffPayload({ open: true, revised: data.result });
      } else if (assistMode === 'peer_review' && data.result) {
        setPeerReviewReport(data.result);
      }
      onUsageChanged?.();
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'اجرای درخواست ناموفق بود.');
    } finally {
      setAiBusyMode(null);
    }
  };

  const hasText = text.trim().length > 0;
  const textareaDir: 'rtl' | 'ltr' =
    !hasText || /[\u0600-\u06FF]/.test(text) ? 'rtl' : 'ltr';
  const autoFixableCount =
    orthography.arabicYehCount +
    orthography.arabicKafCount +
    orthography.missingZwnjMiCount +
    orthography.missingZwnjPluralCount +
    orthography.spacingIssueCount;
  const maxRepeatedCount = stats.topRepeatedWords[0]?.count || 1;
  const initialStyle = detectCitationStyle(
    targetJournal?.citationStyle || activeScope.recommendedCitationStyle,
  );

  return (
    <div className={isCompact ? 'space-y-4' : 'mx-auto max-w-[1260px] px-4 py-7 sm:px-6'}>
      {/* Hero Banner */}
      {!isCompact && (
        <section className="relative mb-5 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C0F3B] via-[#14082B] to-[#0A0416] p-6 text-white shadow-xl sm:p-8">
          <div className="pointer-events-none absolute -left-16 -top-16 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -right-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl" />

          <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1 text-[12px] font-semibold text-violet-200 backdrop-blur-md">
                <ShieldCheck className="h-3.5 w-3.5 text-violet-300" />
                <span>
                  {activeScope.label} · {activeStrictness.label} · استاندارد {activeGuideline.code}
                </span>
              </div>
              <h1 className="text-[23px] font-bold tracking-tight sm:text-[28px]">
                ابزارهای حرفه‌ای تحلیل و داوری پیش‌ازانتشار
              </h1>
              <p className="max-w-[720px] text-[13.5px] leading-relaxed text-violet-100/80">
                ممیزی زنده با پشتیبانی از ۱۴ نوع پژوهش، ۵ سطح سخت‌گیری کالیبره‌شده، ۹ استاندارد گزارش‌دهی و تنظیمات سفارشی آستانه‌ها.
              </p>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-3">
              <div className="rounded-2xl border border-white/15 bg-white/10 px-4 py-2.5 text-center backdrop-blur-md">
                <div className="text-[11px] text-violet-200/85">شاخص سخت‌گیری</div>
                <div className="mt-0.5 text-[20px] font-bold tabular-nums text-white">
                  {formatPersianNumber(rigorIndex)}٪
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#7C3AED] px-4 py-3 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6D28D9]"
              >
                <Sliders className="h-4 w-4 text-violet-100" />
                <span>تنظیمات پیشرفته ارزیابی</span>
              </button>
            </div>
          </div>
        </section>
      )}

      {/* Quick Evaluation Profile Strip */}
      {!isCompact && (
        <div className="mb-5 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex flex-col gap-3.5 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="quick-scope-select"
                  className="text-[12px] font-bold whitespace-nowrap text-[#5B5273] dark:text-[#B8B1CD]"
                >
                  نوع پژوهش:
                </label>
                <select
                  id="quick-scope-select"
                  value={evalSettings.researchScope}
                  onChange={(e) =>
                    updateEvalSettings(
                      applyScopeAndStrictnessPreset(
                        evalSettings,
                        e.target.value as ResearchScopeType,
                        evalSettings.strictnessLevel,
                      ),
                    )
                  }
                  className="min-w-[235px] rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3.5 py-2 text-[12.5px] font-semibold text-[#1E192D] focus:border-[#6D28D9] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#ECEAF5]"
                >
                  {RESEARCH_SCOPES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#E5E0F0] bg-[#FAF8FE] p-1 dark:border-[#2F2A42] dark:bg-[#13111C]">
                {STRICTNESS_LEVELS.map((lvl) => {
                  const active = evalSettings.strictnessLevel === lvl.id;
                  return (
                    <button
                      key={lvl.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() =>
                        updateEvalSettings(
                          applyScopeAndStrictnessPreset(
                            evalSettings,
                            evalSettings.researchScope,
                            lvl.id,
                          ),
                        )
                      }
                      className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-semibold whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                          : 'text-[#645C7A] hover:text-[#1A1626] dark:text-[#A49DB8] dark:hover:text-white'
                      }`}
                    >
                      {lvl.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 text-[12px] text-[#6E6682] sm:justify-end dark:text-[#A49DB8]">
              <span className="tabular-nums">
                {formatPersianNumber(activeCriteriaCount)} محور فعال · سقف جمله{' '}
                {formatPersianNumber(evalSettings.thresholds.maxWordsPerSentence)} واژه · نصاب{' '}
                {formatPersianNumber(evalSettings.thresholds.readinessPassScore)}٪
              </span>
              <button
                type="button"
                onClick={() => setShowSettingsModal(true)}
                className="font-semibold text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
              >
                سفارشی‌سازی
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Action Toolbar */}
      {!isCompact ? (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-3.5 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex flex-wrap items-center gap-2.5">
            <input
              ref={fileRef}
              type="file"
              accept=".txt,.md,.bib,.ris"
              onChange={(e) => void handleLoadFile(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DAD4E8] bg-[#FAF8FE] px-3.5 py-2 text-[12.5px] font-medium text-[#3C3552] hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#13111C] dark:text-[#DFDBF0]"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>بارگذاری فایل</span>
            </button>
            {onPullFromActiveDraft && (
              <button
                type="button"
                onClick={() => {
                  const pulled = onPullFromActiveDraft();
                  if (pulled.trim()) setText(pulled);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DAD4E8] bg-[#FAF8FE] px-3.5 py-2 text-[12.5px] font-medium text-[#3C3552] hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#13111C] dark:text-[#DFDBF0]"
              >
                <FileText className="h-3.5 w-3.5" />
                <span>دریافت از چت فعال</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={!hasText || aiBusyMode !== null}
              onClick={() => void handleRunAiAssist('fix_issues')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-45 dark:bg-[#7C3AED]"
            >
              {aiBusyMode === 'fix_issues' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Wand2 className="h-3.5 w-3.5" />
              )}
              <span>اصلاح هوشمند ساختار با AI</span>
            </button>
            <button
              type="button"
              disabled={!hasText || aiBusyMode !== null}
              onClick={() => void handleRunAiAssist('peer_review')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#C4B5FD] bg-[#F3EFFD] px-4 py-2 text-[12.5px] font-semibold text-[#5B21B6] hover:bg-[#E9E2FB] disabled:opacity-45 dark:border-[#6D28D9]/50 dark:bg-[#2A2044] dark:text-[#DDD6FE]"
            >
              {aiBusyMode === 'peer_review' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>گزارش کامل داوری AI</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E5E0F0] bg-[#FAF8FE] px-3 py-2 text-[11.5px] dark:border-[#2C273F] dark:bg-[#171422]">
          <span className="truncate font-medium text-[#4E4764] dark:text-[#CFC9E2]">
            {activeScope.shortLabel} · {activeStrictness.shortLabel} ({formatPersianNumber(rigorIndex)}٪)
          </span>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#6D28D9] dark:text-[#C4B5FD]"
          >
            <Sliders className="h-3 w-3" />
            <span>تنظیم</span>
          </button>
        </div>
      )}

      {aiError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[12.5px] text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/30 dark:text-rose-300">
          {aiError}
        </div>
      )}

      {/* Tool selector tabs */}
      <div
        role="tablist"
        aria-label="ابزارهای ارزیابی مقاله"
        className="flex flex-wrap items-center gap-1 rounded-2xl border border-[#E5E0F0] bg-white p-2 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]"
      >
        {TOOL_TABS.map((t) => {
          const Icon = t.icon;
          const active = tool === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTool(t.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[12px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED] dark:text-white'
                  : 'text-[#5C5570] hover:bg-[#F2EEF9] hover:text-[#1D192B] dark:text-[#A69FBB] dark:hover:bg-[#221E32]'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{isCompact ? t.shortLabel : t.label}</span>
            </button>
          );
        })}
      </div>

      {/* Shared textarea in full mode */}
      {!isCompact && (
        <div className="mt-5 rounded-3xl border border-[#E5E0F0] bg-white p-5 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#736B88] dark:text-[#9D95B4]">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#F3EEFD] px-2.5 py-1 font-semibold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                {activeScope.shortLabel} · {activeStrictness.badge}
              </span>
              <span className="tabular-nums">
                {formatPersianNumber(stats.wordCount)} واژه ·{' '}
                {formatPersianNumber(readability.sentenceCount)} جمله ·{' '}
                آمادگی: {formatPersianNumber(checklist.readinessPct)}٪
              </span>
            </div>
            {text.length > 0 && (
              <button
                type="button"
                onClick={() => setText('')}
                className="font-medium text-[#78708D] hover:text-rose-600 dark:hover:text-rose-400"
              >
                پاک کردن متن
              </button>
            )}
          </div>
          <textarea
            rows={7}
            dir={textareaDir}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-label="متن مقاله برای تحلیل و ارزیابی"
            placeholder="متن مقاله، پیش‌نویس پایان‌نامه یا پروپوزال خود را اینجا وارد کنید تا همه ابزارها بر اساس تنظیمات فعال به‌صورت زنده آن را تحلیل و ارزیابی کنند..."
            className={`w-full resize-y rounded-2xl border border-[#DFD9ED] bg-[#FAF8FE] p-4 text-[14px] leading-8 text-[#1B1728] placeholder:text-[#8E87A3] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#ECEAF5] ${
              textareaDir === 'rtl' ? 'text-right' : 'text-left'
            }`}
          />
        </div>
      )}

      {/* Tool Panel Body */}
      <div className={isCompact ? '' : 'mt-6'}>
        {tool === 'citations' && (
          <CitationEvaluatorPanel
            mode={mode}
            controlledText={text}
            onChangeText={setText}
            initialStyle={initialStyle}
            onUsageChanged={onUsageChanged}
            hideOuterHeader
            hideInput={!isCompact}
          />
        )}

        {tool === 'structure' && (
          <div className="space-y-5">
            {!isCompact && journals.length > 0 && (
              <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
                <label
                  htmlFor="analysis-journal-select"
                  className="text-[13px] font-bold text-[#1A1626] dark:text-[#F4F2FA]"
                >
                  انتخاب مجله هدف ناشر:
                </label>
                <select
                  id="analysis-journal-select"
                  value={selectedJournalId}
                  onChange={(e) => setSelectedJournalId(e.target.value)}
                  className="min-w-[240px] rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3.5 py-2 text-[13px] text-[#1E192D] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#ECEAF5]"
                >
                  {journals.map((j) => (
                    <option key={j.id} value={j.id}>
                      {j.name} ({j.citationStyle}) - {j.publisher}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {targetJournal ? (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                    <div className="text-[12px] font-medium text-[#736B88] dark:text-[#9D95B4]">
                      حجم کل واژگان مقاله
                    </div>
                    <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                      {formatPersianNumber(compliance.wordCount)} /{' '}
                      {formatPersianNumber(
                        evalSettings.hasCustomThresholds
                          ? evalSettings.thresholds.maxWordCount
                          : targetJournal.wordLimit,
                      )}
                    </div>
                    <div
                      className={`mt-2 inline-flex items-center gap-1.5 rounded-full px-3 py-0.5 text-[11.5px] font-semibold ${
                        compliance.wordCount >
                        (evalSettings.hasCustomThresholds
                          ? evalSettings.thresholds.maxWordCount
                          : targetJournal.wordLimit)
                          ? 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                          : 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                      }`}
                    >
                      {compliance.wordCount >
                      (evalSettings.hasCustomThresholds
                        ? evalSettings.thresholds.maxWordCount
                        : targetJournal.wordLimit) ? (
                        <>
                          <XCircle className="h-3.5 w-3.5" />
                          <span>بیش از سقف مجاز</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>در محدوده استاندارد</span>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                    <div className="text-[12px] font-medium text-[#736B88] dark:text-[#9D95B4]">
                      چکیده و استناد
                    </div>
                    <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                      {formatPersianNumber(abstractReport.wordCount)} /{' '}
                      {formatPersianNumber(effectiveAbstractLimit)}
                    </div>
                    <div className="mt-2 text-[12px] text-[#6E6682] dark:text-[#A49DB8]">
                      شیوه ارجاع: {targetJournal.citationStyle}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                    <div className="text-[12px] font-medium text-[#736B88] dark:text-[#9D95B4]">
                      پوشش بخش‌های ساختاری
                    </div>
                    <div className="mt-1.5 text-[20px] font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                      {formatPersianNumber(compliance.coveredSections.length)} از{' '}
                      {formatPersianNumber(targetJournal.sections.length)}
                    </div>
                    <div className="mt-2 text-[12px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                      {formatPersianNumber(
                        Math.round(
                          (compliance.coveredSections.length /
                            Math.max(1, targetJournal.sections.length)) *
                            100,
                        ),
                      )}
                      ٪ تکمیل
                    </div>
                  </div>
                </div>

                <div className="divide-y divide-[#EFEBF7] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
                  {targetJournal.sections.map((sec) => {
                    const covered = compliance.coveredSections.includes(sec);
                    return (
                      <div
                        key={sec}
                        className="flex items-center justify-between gap-3 px-5 py-4 text-[13.5px]"
                      >
                        <div className="flex items-center gap-2.5">
                          {covered ? (
                            <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Circle className="h-4.5 w-4.5 text-[#A49DB8]" />
                          )}
                          <span className="font-semibold text-[#1E192D] dark:text-[#ECEAF5]">
                            {sec}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-3 py-0.5 text-[12px] font-semibold ${
                            covered
                              ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                              : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                          }`}
                        >
                          {covered ? 'یافت شد' : 'مفقود در متن'}
                        </span>
                      </div>
                    );
                  })}
                </div>
                {targetJournal.constraints && (
                  <p className="rounded-2xl border border-[#E5E0F0] bg-[#FAF8FE] p-4 text-[13px] leading-7 text-[#4A435F] dark:border-[#2C273F] dark:bg-[#191625] dark:text-[#D1CBE3]">
                    <strong className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      ضوابط اختصاصی {targetJournal.name}:{' '}
                    </strong>
                    {targetJournal.constraints}
                  </p>
                )}
              </div>
            ) : (
              <EmptyState message="مجله‌ای برای مقایسه انتخاب نشده است." />
            )}
          </div>
        )}

        {tool === 'readability' &&
          (!hasText ? (
            <EmptyState message="برای تحلیل خوانایی و لحن علمی، متن مقاله را وارد کنید." />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <MetricCard
                  label={`امتیاز سبک علمی (${activeStrictness.shortLabel})`}
                  value={`${formatPersianNumber(readability.academicScore)}٪`}
                  tone={
                    readability.academicScore >= evalSettings.thresholds.readinessPassScore
                      ? 'good'
                      : readability.academicScore >= 55
                        ? 'warn'
                        : 'bad'
                  }
                />
                <MetricCard
                  label="میانگین واژه در جمله"
                  value={formatPersianNumber(readability.avgWordsPerSentence)}
                  tone={
                    readability.avgWordsPerSentence > evalSettings.thresholds.maxWordsPerSentence
                      ? 'bad'
                      : 'good'
                  }
                />
                <MetricCard
                  label="زمان مطالعه تخمینی"
                  value={`${formatPersianNumber(readability.readingTimeMinutes)} دقیقه`}
                />
                <MetricCard
                  label={`جملات طولانی (>${formatPersianNumber(readability.maxWordsPerSentenceUsed)} واژه)`}
                  value={formatPersianNumber(readability.longSentencesCount)}
                  tone={readability.longSentencesCount > 0 ? 'warn' : 'good'}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    واژگان غیررسمی و محاوره‌ای شناسایی‌شده
                  </h3>
                  {readability.informalHits.length === 0 ? (
                    <p className="flex items-center gap-2 text-[13px] text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4.5 w-4.5" />
                      <span>متن کاملاً رسمی و آکادمیک است.</span>
                    </p>
                  ) : (
                    <ul className="space-y-2 text-[13px]">
                      {readability.informalHits.map((h) => (
                        <li
                          key={h.term}
                          className="flex items-center justify-between border-b border-[#F2EEF9] pb-2 last:border-0 last:pb-0 dark:border-[#242034]"
                        >
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            {h.term}
                          </span>
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800 tabular-nums dark:bg-amber-950/40 dark:text-amber-300">
                            {formatPersianNumber(h.count)} بار
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    شاخص‌های پاراگراف‌بندی و احتیاط علمی
                  </h3>
                  <div className="space-y-2.5 text-[13px] text-[#4E4764] tabular-nums dark:text-[#CFC9E2]">
                    <div className="flex justify-between border-b border-[#F2EEF9] pb-2 dark:border-[#242034]">
                      <span>تعداد کل پاراگراف‌ها:</span>
                      <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(readability.paragraphCount)}
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-[#F2EEF9] pb-2 dark:border-[#242034]">
                      <span>میانگین واژه در هر پاراگراف:</span>
                      <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                        {formatPersianNumber(readability.avgWordsPerParagraph)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>
                        عبارت‌های احتیاط علمی (هدف: ≥
                        {formatPersianNumber(evalSettings.thresholds.minHedgingCount)}):
                      </span>
                      <span
                        className={`font-semibold ${
                          readability.hedgingDeficit
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-[#6D28D9] dark:text-[#C4B5FD]'
                        }`}
                      >
                        {formatPersianNumber(readability.hedgingHits)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {readability.longSentenceSamples.length > 0 && (
                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    نمونه جملات طولانی‌تر از آستانه تنظیم‌شده (نیازمند تقطیر و تفکیک)
                  </h3>
                  <ul className="space-y-2.5 text-[13px] leading-7 text-[#554E6A] dark:text-[#B9B2CE]">
                    {readability.longSentenceSamples.map((s, idx) => (
                      <li
                        key={idx}
                        className="rounded-xl bg-[#FAF8FE] p-3 dark:bg-[#1D192B]"
                      >
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          ))}

        {tool === 'abstract' &&
          (!hasText ? (
            <EmptyState message="برای بررسی چکیده و کلیدواژه‌ها، متن مقاله را وارد کنید." />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <MetricCard
                  label="طول واژگان چکیده"
                  value={
                    abstractReport.wordLimit > 0
                      ? `${formatPersianNumber(abstractReport.wordCount)} / ${formatPersianNumber(abstractReport.wordLimit)}`
                      : formatPersianNumber(abstractReport.wordCount)
                  }
                  tone={
                    !abstractReport.found || abstractReport.isOverLimit ? 'bad' : 'good'
                  }
                />
                <MetricCard
                  label={`کلیدواژه‌ها (بازه ${formatPersianNumber(abstractReport.minKeywords)}–${formatPersianNumber(abstractReport.maxKeywords)})`}
                  value={formatPersianNumber(abstractReport.keywordCount)}
                  tone={abstractReport.keywordsInRange ? 'good' : 'warn'}
                />
                <MetricCard
                  label="پوشش ساختار چکیده"
                  value={`${formatPersianNumber(abstractReport.structuredScorePct)}٪`}
                  tone={
                    abstractReport.hasForbiddenCitations
                      ? 'bad'
                      : abstractReport.structuredScorePct >= 75
                        ? 'good'
                        : 'warn'
                  }
                />
              </div>

              <div className="divide-y divide-[#EFEBF7] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
                {[
                  { label: 'بیان زمینه، ضرورت و هدف پژوهش', ok: abstractReport.hasBackground },
                  { label: 'تشریح روش‌شناسی و جامعه آماری', ok: abstractReport.hasMethods },
                  { label: 'ارائه دستاوردها و یافته‌های کلیدی', ok: abstractReport.hasFindings },
                  { label: 'نتیجه‌گیری روشن و کاربردی', ok: abstractReport.hasConclusion },
                  { label: 'نبود ارجاع/استناد غیرمجاز درون چکیده', ok: !abstractReport.hasForbiddenCitations },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between px-5 py-4 text-[13.5px]"
                  >
                    <span className="flex items-center gap-2.5 font-medium text-[#1E192D] dark:text-[#ECEAF5]">
                      {item.ok ? (
                        <CheckCircle2 className="h-4.5 w-4.5 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <AlertTriangle className="h-4.5 w-4.5 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>{item.label}</span>
                    </span>
                    <span
                      className={`rounded-full px-3 py-0.5 text-[12px] font-semibold ${
                        item.ok
                          ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                          : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                      }`}
                    >
                      {item.ok ? 'استاندارد' : 'نیازمند بررسی'}
                    </span>
                  </div>
                ))}
              </div>

              {abstractReport.keywords.length > 0 && (
                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-2 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    کلیدواژه‌های استخراج‌شده
                  </h3>
                  <p className="text-[13.5px] leading-7 text-[#4E4764] dark:text-[#CFC9E2]">
                    {abstractReport.keywords.join(' · ')}
                  </p>
                </div>
              )}
            </div>
          ))}

        {tool === 'stats' &&
          (!hasText ? (
            <EmptyState message="برای محاسبه آمار متن و تکرار واژگان، پیش‌نویس را وارد کنید." />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                <MetricCard
                  label="کل واژگان"
                  value={formatPersianNumber(stats.wordCount)}
                />
                <MetricCard
                  label="کاراکتر (با فاصله)"
                  value={formatPersianNumber(stats.charWithSpaces)}
                />
                <MetricCard
                  label="تنوع واژگانی"
                  value={`${formatPersianNumber(stats.lexicalDiversityPct)}٪`}
                />
                <MetricCard
                  label="واژگان یکتا"
                  value={formatPersianNumber(stats.uniqueWordCount)}
                />
              </div>

              <div className="grid grid-cols-3 gap-4">
                <MetricCard
                  label="تعداد سرعنوان‌ها (Headings)"
                  value={formatPersianNumber(stats.headingCount)}
                />
                <MetricCard
                  label="جداول متن (Markdown)"
                  value={formatPersianNumber(stats.tableCount)}
                />
                <MetricCard
                  label="آیتم‌های فهرست"
                  value={formatPersianNumber(stats.listItemCount)}
                />
              </div>

              <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <h3 className="mb-4 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  پرتکرارترین واژگان محتوایی متن
                </h3>
                {stats.topRepeatedWords.length === 0 ? (
                  <p className="text-[13px] text-[#736B88] dark:text-[#9D95B4]">
                    واژه محتوایی پرتکراری یافت نشد.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {stats.topRepeatedWords.map((item) => (
                      <div key={item.word} className="space-y-1.5">
                        <div className="flex items-center justify-between text-[13px]">
                          <span className="font-semibold text-[#221D32] dark:text-[#ECEAF5]">
                            {item.word}
                          </span>
                          <span className="text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                            {formatPersianNumber(item.count)} بار
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-[#EFEBF7] dark:bg-[#262138]">
                          <div
                            className="h-full rounded-full bg-[#6D28D9] dark:bg-[#8B5CF6]"
                            style={{
                              width: `${Math.max(8, Math.round((item.count / maxRepeatedCount) * 100))}%`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ))}

        {tool === 'claims' &&
          (!hasText ? (
            <EmptyState message="برای ممیزی ادعاها، اعداد آماری و جای‌نگهدارها متن را وارد کنید." />
          ) : (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <MetricCard
                  label="سطح ریسک ادعاها"
                  value={
                    claims.claimRiskLevel === 'high'
                      ? 'بالا (نیازمند اصلاح)'
                      : claims.claimRiskLevel === 'medium'
                        ? 'متوسط'
                        : 'ایمن و علمی'
                  }
                  tone={
                    claims.claimRiskLevel === 'high'
                      ? 'bad'
                      : claims.claimRiskLevel === 'medium'
                        ? 'warn'
                        : 'good'
                  }
                />
                <MetricCard
                  label={`ادعای مطلق (سقف مجاز: ${formatPersianNumber(claims.maxAbsoluteClaimsAllowed)})`}
                  value={formatPersianNumber(claims.totalAbsoluteClaimCount)}
                  tone={claims.exceedsClaimThreshold ? 'bad' : 'good'}
                />
                <MetricCard
                  label="وضعیت شواهد آماری"
                  value={
                    claims.missingRequiredStats
                      ? 'یافت نشد (الزامی)'
                      : `${formatPersianNumber(claims.statisticalMentions.length)} دسته`
                  }
                  tone={claims.missingRequiredStats ? 'warn' : 'good'}
                />
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    ادعاهای مطلق نیازمند تلطیف علمی
                  </h3>
                  {claims.absoluteClaims.length === 0 ? (
                    <p className="flex items-center gap-2 text-[13px] text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4.5 w-4.5" />
                      <span>ادعای مطلق بدون پشتوانه یافت نشد.</span>
                    </p>
                  ) : (
                    <ul className="space-y-2 text-[13px]">
                      {claims.absoluteClaims.map((c) => (
                        <li
                          key={c.term}
                          className="flex items-center justify-between border-b border-[#F2EEF9] pb-2 last:border-0 last:pb-0 dark:border-[#242034]"
                        >
                          <span className="font-semibold text-amber-800 dark:text-amber-300">
                            {c.term}
                          </span>
                          <span className="rounded-md bg-amber-50 px-2 py-0.5 text-[11.5px] font-semibold text-amber-800 tabular-nums dark:bg-amber-950/40 dark:text-amber-300">
                            {formatPersianNumber(c.count)} بار
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                  <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    جای‌نگهدارها و متون تکمیل‌نشده
                  </h3>
                  {claims.placeholders.length === 0 ? (
                    <p className="flex items-center gap-2 text-[13px] text-emerald-700 dark:text-emerald-400">
                      <CheckCircle2 className="h-4.5 w-4.5" />
                      <span>هیچ جای‌نگهدار خالی در متن باقی نمانده است.</span>
                    </p>
                  ) : (
                    <ul className="space-y-2 text-[13px] text-rose-700 dark:text-rose-400">
                      {claims.placeholders.map((p) => (
                        <li key={p} className="flex items-center gap-2 font-medium">
                          <XCircle className="h-4 w-4 shrink-0" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 md:col-span-2 dark:border-[#2C273F] dark:bg-[#171422]">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      الگوهای آماری و ارجاع به شکل/جدول
                    </h3>
                    <span className="rounded-lg bg-[#F3EEFD] px-2.5 py-1 text-[12px] font-semibold text-[#6D28D9] tabular-nums dark:bg-[#282042] dark:text-[#C4B5FD]">
                      ارجاعات شکل/جدول: {formatPersianNumber(claims.figureTableRefs)}
                    </span>
                  </div>
                  {claims.statisticalMentions.length === 0 ? (
                    <p className="text-[13px] text-[#736B88] dark:text-[#9D95B4]">
                      الگوی آماری (p-value، CI، SD، AUC، I² یا n=) در متن شناسایی نشد.
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                      {claims.statisticalMentions.map((s) => (
                        <div
                          key={s.pattern}
                          className="rounded-xl bg-[#FAF8FE] p-3 text-[13px] dark:bg-[#1D192B]"
                        >
                          <div className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                            {s.pattern}
                          </div>
                          <div className="mt-1 font-bold text-[#1A1626] tabular-nums dark:text-[#F4F2FA]">
                            {formatPersianNumber(s.count)} مورد
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

        {tool === 'orthography' &&
          (!hasText ? (
            <EmptyState message="برای ویراستاری حروف عربی، نیم‌فاصله و فاصله‌گذاری فارسی متن را وارد کنید." />
          ) : (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
                <div className="text-[13.5px]">
                  <span className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                    مجموع ایرادات نگارشی و تایپی شناسایی‌شده:{' '}
                  </span>
                  <span className="font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {formatPersianNumber(orthography.totalIssues)}
                  </span>
                  <span className="mr-2 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                    (قاعده ارقام:{' '}
                    {evalSettings.digitStyle === 'persian'
                      ? 'فارسی'
                      : evalSettings.digitStyle === 'latin'
                        ? 'لاتین'
                        : 'آزاد'}
                    )
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleCopyFixed}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3.5 py-2 text-[12.5px] font-medium text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#322C47] dark:bg-[#191625] dark:text-[#CFC9E2]"
                  >
                    {copiedFixed ? (
                      <Check className="h-4 w-4 text-emerald-600" />
                    ) : (
                      <Copy className="h-4 w-4" />
                    )}
                    <span>کپی نسخه اصلاح‌شده</span>
                  </button>
                  <button
                    type="button"
                    disabled={autoFixableCount === 0}
                    onClick={handleApplyOrthographyFix}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50 dark:bg-[#7C3AED]"
                  >
                    <Wand2 className="h-4 w-4" />
                    <span>
                      {fixedNotice
                        ? 'انجام شد'
                        : autoFixableCount === 0
                          ? 'مورد قابل اصلاح خودکار نیست'
                          : `اصلاح خودکار نگارش (${formatPersianNumber(autoFixableCount)})`}
                    </span>
                  </button>
                </div>
              </div>

              {orthography.issues.length === 0 ? (
                <div className="rounded-2xl border border-[#E5E0F0] bg-white px-6 py-12 text-center text-[13.5px] text-emerald-700 dark:border-[#2C273F] dark:bg-[#171422] dark:text-emerald-400">
                  <CheckCircle2 className="mx-auto mb-2 h-6 w-6" />
                  <p className="font-semibold">نگارش فارسی متن کاملاً تمیز، استاندارد و بدون خطاست.</p>
                </div>
              ) : (
                <div className="divide-y divide-[#EFEBF7] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
                  {orthography.issues.map((issue) => (
                    <div key={issue.id} className="px-5 py-4">
                      <div className="flex items-center justify-between gap-2 text-[13.5px]">
                        <span className="flex items-center gap-2.5 font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                          <AlertTriangle className="h-4.5 w-4.5 shrink-0 text-amber-600 dark:text-amber-400" />
                          <span>{issue.label}</span>
                        </span>
                        <span className="rounded-md bg-amber-50 px-2.5 py-0.5 text-[12px] font-semibold text-amber-800 tabular-nums dark:bg-amber-950/40 dark:text-amber-300">
                          {formatPersianNumber(issue.count)} مورد
                        </span>
                      </div>
                      <p className="mt-1.5 text-[12.5px] leading-6 text-[#6D6582] dark:text-[#9D95B4]">
                        {issue.suggestion}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}

        {tool === 'checklist' && (
          <div className="space-y-5">
            <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
              <div className="flex flex-wrap items-center justify-between gap-3 text-[14px]">
                <div>
                  <span className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    شاخص آمادگی ارسال ({formatPersianNumber(checklist.passedCount)} از{' '}
                    {formatPersianNumber(checklist.items.length)} معیار)
                  </span>
                  <div className="mt-1 text-[12px] text-[#6E6682] tabular-nums dark:text-[#A49DB8]">
                    حد نصاب سطح {activeStrictness.shortLabel}:{' '}
                    {formatPersianNumber(checklist.targetScorePct)}٪
                    {checklist.missingCriticalCount > 0 && (
                      <span className="mr-2 font-semibold text-rose-600 dark:text-rose-400">
                        · {formatPersianNumber(checklist.missingCriticalCount)} معیار حیاتی ناقص
                      </span>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-2.5">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-[12px] font-semibold ${
                      checklist.meetsTargetThreshold
                        ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                    }`}
                  >
                    {checklist.meetsTargetThreshold ? 'تاییدشده برای سطح هدف' : 'نیازمند تکمیل'}
                  </span>
                  <span className="text-[18px] font-bold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
                    {formatPersianNumber(checklist.readinessPct)}٪
                  </span>
                </div>
              </div>
              <div className="relative mt-3 h-2.5 w-full overflow-hidden rounded-full bg-[#EFEBF7] dark:bg-[#262138]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    checklist.meetsTargetThreshold
                      ? 'bg-emerald-600 dark:bg-emerald-500'
                      : 'bg-[#6D28D9] dark:bg-[#8B5CF6]'
                  }`}
                  style={{ width: `${checklist.readinessPct}%` }}
                />
              </div>
            </div>

            {groupedChecklist.map((section) => (
              <div key={section.group} className="space-y-2">
                <h3 className="px-1 text-[13px] font-bold text-[#4E4764] dark:text-[#C8C2DC]">
                  {section.title}
                </h3>
                <div className="divide-y divide-[#EFEBF7] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
                  {section.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-start justify-between gap-4 px-5 py-4"
                    >
                      <div className="flex items-start gap-3">
                        {item.passed ? (
                          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                        ) : item.critical ? (
                          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500 dark:text-rose-400" />
                        ) : (
                          <Circle className="mt-0.5 h-5 w-5 shrink-0 text-[#A49DB8]" />
                        )}
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-[13.5px] font-bold text-[#1E192D] dark:text-[#ECEAF5]">
                            <span>{item.label}</span>
                            {item.critical && (
                              <span className="rounded bg-rose-50 px-1.5 py-0.5 text-[10.5px] font-semibold text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                                حیاتی
                              </span>
                            )}
                          </div>
                          <div className="mt-1 text-[12.5px] leading-6 text-[#736B88] dark:text-[#9D95B4]">
                            {item.note}
                          </div>
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-3 py-0.5 text-[12px] font-semibold ${
                          item.passed
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300'
                            : 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300'
                        }`}
                      >
                        {item.passed ? 'تکمیل شده' : 'نیازمند بررسی'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Rich Evaluation Settings Modal */}
      <EvaluationSettingsModal
        open={showSettingsModal}
        settings={evalSettings}
        onSave={updateEvalSettings}
        onClose={() => setShowSettingsModal(false)}
      />

      {/* Diff preview before applying AI fix */}
      <DiffPreviewModal
        open={diffPayload.open}
        title="مقایسه نسخه فعلی با اصلاح هوشمند AI"
        subtitle={`تغییرات مطابق پروفایل «${activeScope.shortLabel} / ${activeStrictness.shortLabel}» بررسی و سپس اعمال شود`}
        originalText={text}
        revisedText={diffPayload.revised}
        applyLabel="اعمال نسخه اصلاح‌شده"
        onApply={(revised) => setText(revised)}
        onClose={() => setDiffPayload((p) => ({ ...p, open: false }))}
      />

      {/* Peer review report modal */}
      {peerReviewReport && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-3 backdrop-blur-[2px] sm:p-6"
          onClick={() => setPeerReviewReport(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="گزارش داوری علمی هوش مصنوعی"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[86vh] w-full max-w-[820px] flex-col overflow-hidden rounded-3xl border border-[#E4DFEF] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#171422]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#ECE7F4] px-5 py-4 dark:border-[#28233A]">
              <h2 className="flex items-center gap-2.5 text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                <Sparkles className="h-5 w-5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                <span>
                  گزارش کامل داوری AI ({activeScope.shortLabel} · {activeStrictness.shortLabel})
                </span>
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await navigator.clipboard.writeText(peerReviewReport);
                    setCopiedReview(true);
                    setTimeout(() => setCopiedReview(false), 1600);
                  }}
                  className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-[#DCD6EA] px-3 text-[12px] font-semibold text-[#4E4764] hover:border-[#C4B5FD] dark:border-[#322C47] dark:text-[#CFC9E2]"
                >
                  {copiedReview ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>کپی گزارش</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPeerReviewReport(null)}
                  aria-label="بستن گزارش داوری"
                  className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6480] hover:bg-[#F2EEF9] dark:hover:bg-[#28223C]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 py-5">
              <article className="article-prose mx-auto max-w-[72ch]">
                <ReactMarkdown remarkPlugins={[remarkGfm]}>
                  {peerReviewReport}
                </ReactMarkdown>
              </article>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function MetricCard({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'good' | 'warn' | 'bad';
}) {
  const valueClass =
    tone === 'good'
      ? 'text-emerald-700 dark:text-emerald-400'
      : tone === 'warn'
        ? 'text-amber-700 dark:text-amber-400'
        : tone === 'bad'
          ? 'text-rose-700 dark:text-rose-400'
          : 'text-[#1A1626] dark:text-[#F4F2FA]';

  return (
    <div className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#181524]">
      <div className="text-[12px] font-medium text-[#736B88] dark:text-[#9D95B4]">{label}</div>
      <div className={`mt-1 text-[20px] font-bold tabular-nums ${valueClass}`}>{value}</div>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="rounded-3xl border border-[#E6E1F0] bg-white px-6 py-12 text-center dark:border-[#2C273F] dark:bg-[#181524]">
      <p className="text-[14px] font-medium text-[#6E6783] dark:text-[#A39CB7]">{message}</p>
    </div>
  );
}
