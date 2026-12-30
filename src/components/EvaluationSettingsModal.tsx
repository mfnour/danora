import { useEffect, useMemo, useState } from 'react';
import {
  BookOpenCheck,
  Check,
  FileCheck2,
  Languages,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  X,
} from 'lucide-react';
import { formatPersianNumber } from '../utils/articleLogic';
import {
  DISCIPLINE_PRESETS,
  REPORTING_GUIDELINES,
  RESEARCH_CATEGORIES,
  RESEARCH_SCOPES,
  REVIEW_PERSONAS,
  STRICTNESS_LEVELS,
  applyScopeAndStrictnessPreset,
  buildDefaultEvaluationSettings,
  countActiveCriteria,
  estimateStrictnessScoreDelta,
  getReportingGuidelineConfig,
  getResearchScopeConfig,
  getStrictnessConfig,
  type AuditCriteriaToggles,
  type DisciplineId,
  type EvaluationSettings,
  type ResearchCategoryId,
} from '../utils/evaluationConfig';

type SettingsTabId = 'scope' | 'strictness' | 'criteria' | 'language';

const MODAL_TABS: Array<{ id: SettingsTabId; label: string; icon: typeof BookOpenCheck }> = [
  { id: 'scope', label: 'نوع پژوهش و قالب', icon: BookOpenCheck },
  { id: 'strictness', label: 'سخت‌گیری و رویکرد', icon: ShieldCheck },
  { id: 'criteria', label: 'معیارها و آستانه‌ها', icon: SlidersHorizontal },
  { id: 'language', label: 'استاندارد و زبان', icon: Languages },
];

const CRITERIA_META: Array<{
  key: keyof AuditCriteriaToggles;
  label: string;
  desc: string;
}> = [
  {
    key: 'checkStructure',
    label: 'ساختار، عنوان، چکیده و منابع',
    desc: 'بررسی حضور بخش‌های اصلی، محدوده واژگان و کلیدواژه‌ها.',
  },
  {
    key: 'checkReportingGuideline',
    label: 'الزامات استاندارد گزارش‌دهی',
    desc: 'اعمال چک‌های اختصاصی استاندارد انتخاب‌شده (مانند PRISMA یا CONSORT).',
  },
  {
    key: 'checkStatistics',
    label: 'ممیزی شواهد و شاخص‌های آماری',
    desc: 'پایش p-value، فاصله اطمینان، حجم نمونه (n=)، SD/AUC یا ناهمگنی I².',
  },
  {
    key: 'checkAbsoluteClaims',
    label: 'حساسیت به ادعاهای مطلق',
    desc: 'هشدار نسبت به عبارات قطعی و بدون پشتوانه مانند «همیشه» یا «ثابت می‌کند».',
  },
  {
    key: 'checkEthics',
    label: 'بیانیه اخلاق و تعارض منافع',
    desc: 'بررسی وجود تاییدیه اخلاقی، حمایت مالی و عدم تعارض منافع.',
  },
  {
    key: 'checkDataAvailability',
    label: 'شفافیت دسترسی به داده‌ها / کد',
    desc: 'ارزیابی بازتولیدپذیری و ارائه مخزن داده یا کد پژوهش.',
  },
  {
    key: 'checkLimitations',
    label: 'بیان محدودیت‌های پژوهش',
    desc: 'بررسی ارائه منصفانه محدودیت‌های روش‌شناسی یا نمونه آماری.',
  },
  {
    key: 'checkOrthography',
    label: 'نگارش فارسی، نیم‌فاصله و لحن',
    desc: 'بررسی حروف عربی، نیم‌فاصله، فاصله‌گذاری و واژگان غیررسمی.',
  },
  {
    key: 'checkMixedDigits',
    label: 'یکنواختی ارقام عددی',
    desc: 'هشدار هنگام تداخل ارقام فارسی و انگلیسی بر اساس سبک انتخابی شما.',
  },
];

interface EvaluationSettingsModalProps {
  open: boolean;
  settings: EvaluationSettings;
  onSave: (next: EvaluationSettings) => void;
  onClose: () => void;
}

export function EvaluationSettingsModal({
  open,
  settings,
  onSave,
  onClose,
}: EvaluationSettingsModalProps) {
  const [draft, setDraft] = useState<EvaluationSettings>(settings);
  const [tab, setTab] = useState<SettingsTabId>('scope');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ResearchCategoryId>('all');
  const [scopeQuery, setScopeQuery] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(settings);
      setScopeQuery('');
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredScopes = useMemo(() => {
    const q = scopeQuery.trim().toLowerCase();
    return RESEARCH_SCOPES.filter((scope) => {
      if (categoryFilter !== 'all' && scope.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        scope.label.toLowerCase().includes(q) ||
        scope.desc.toLowerCase().includes(q) ||
        scope.badge.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, scopeQuery]);

  if (!open) return null;

  const activeScope = getResearchScopeConfig(draft.researchScope);
  const activeStrictness = getStrictnessConfig(draft.strictnessLevel);
  const activeGuideline = getReportingGuidelineConfig(draft.reportingGuideline);
  const activeCriteriaCount = countActiveCriteria(draft.criteria);
  const rigorIndex = estimateStrictnessScoreDelta(draft);

  const updateThreshold = <K extends keyof EvaluationSettings['thresholds']>(
    key: K,
    value: number,
  ) => {
    setDraft((prev) => ({
      ...prev,
      hasCustomThresholds: true,
      thresholds: {
        ...prev.thresholds,
        [key]: Number.isFinite(value) ? value : prev.thresholds[key],
      },
    }));
  };

  const toggleCriteria = (key: keyof AuditCriteriaToggles) => {
    setDraft((prev) => ({
      ...prev,
      criteria: {
        ...prev.criteria,
        [key]: !prev.criteria[key],
      },
    }));
  };

  const handleResetToPreset = () => {
    setDraft((prev) => ({
      ...buildDefaultEvaluationSettings(prev.researchScope, prev.strictnessLevel),
      language: prev.language,
      digitStyle: prev.digitStyle,
      discipline: prev.discipline,
      customNotes: prev.customNotes,
    }));
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="تنظیمات پیشرفته نوع پژوهش و سطح سخت‌گیری ارزیابی"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E5E0F0] bg-white shadow-2xl dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#F1EFF8]"
      >
        {/* Header */}
        <div className="border-b border-[#EFEBF7] bg-[#FAF9FD] px-5 py-4 sm:px-6 dark:border-[#28233A] dark:bg-[#14111E]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="flex items-center gap-2 text-[17px] font-bold text-[#1A1626] sm:text-[18px] dark:text-[#F4F2FA]">
                <SlidersHorizontal className="h-5 w-5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                <span>تنظیمات نوع پژوهش و سطح سخت‌گیری ارزیابی</span>
              </h2>
              <p className="mt-1 text-[12.5px] text-[#6E6682] dark:text-[#A49DB8]">
                تمام معیارها، آستانه‌های امتیازدهی، چک‌لیست داوری و دستورالعمل هوش مصنوعی بر اساس این پروفایل تنظیم می‌شوند.
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="بستن تنظیمات ارزیابی"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#6B6480] transition-colors hover:bg-[#ECE7F6] hover:text-[#1A1626] dark:hover:bg-[#252036] dark:hover:text-white"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          {/* Modal Tabs */}
          <div
            role="tablist"
            aria-label="بخش‌های تنظیمات ارزیابی"
            className="mt-4 flex items-center gap-1.5 overflow-x-auto pb-0.5"
          >
            {MODAL_TABS.map((t) => {
              const Icon = t.icon;
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setTab(t.id)}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-3.5 py-2 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                      : 'text-[#5C5570] hover:bg-[#EFEBF7] hover:text-[#1A1626] dark:text-[#A69FBB] dark:hover:bg-[#221E32]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {tab === 'scope' && (
            <div className="space-y-4">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8E87A3]" />
                  <input
                    type="text"
                    value={scopeQuery}
                    onChange={(e) => setScopeQuery(e.target.value)}
                    placeholder="جست‌وجو در ۱۴ نوع پژوهش (مثلاً PRISMA، پایان‌نامه، بالینی)..."
                    aria-label="جست‌وجو در انواع پژوهش"
                    className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] py-2 pr-9 pl-3 text-[13px] text-[#1A1626] placeholder:text-[#8E87A3] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#12101A] dark:text-[#F1EFF8]"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCategoryFilter('all')}
                    className={`rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      categoryFilter === 'all'
                        ? 'bg-[#F3EFFE] text-[#4C1D95] dark:bg-[#2C204C] dark:text-[#DDD6FE]'
                        : 'text-[#6D6582] hover:bg-[#F3F1F8] dark:text-[#9D95B4] dark:hover:bg-[#221E32]'
                    }`}
                  >
                    همه ({formatPersianNumber(RESEARCH_SCOPES.length)})
                  </button>
                  {RESEARCH_CATEGORIES.map((cat) => {
                    const active = categoryFilter === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setCategoryFilter(cat.id)}
                        className={`rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                          active
                            ? 'bg-[#F3EFFE] text-[#4C1D95] dark:bg-[#2C204C] dark:text-[#DDD6FE]'
                            : 'text-[#6D6582] hover:bg-[#F3F1F8] dark:text-[#9D95B4] dark:hover:bg-[#221E32]'
                        }`}
                      >
                        {cat.label.split(' و ')[0]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {filteredScopes.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#DFD9ED] py-10 text-center text-[13px] text-[#736B88] dark:border-[#322C47] dark:text-[#9D95B4]">
                  نوع پژوهشی با این عبارت یافت نشد.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {filteredScopes.map((scope) => {
                    const active = draft.researchScope === scope.id;
                    return (
                      <button
                        key={scope.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraft((prev) =>
                            applyScopeAndStrictnessPreset(prev, scope.id, prev.strictnessLevel),
                          )
                        }
                        className={`flex flex-col rounded-2xl border p-4 text-right transition-all ${
                          active
                            ? 'border-[#6D28D9] bg-[#F6F2FF] shadow-xs dark:border-[#8B5CF6] dark:bg-[#251C3E]'
                            : 'border-[#E5E0F0] bg-white hover:border-[#C4B5FD] hover:bg-[#FCFBFF] dark:border-[#2C273F] dark:bg-[#13111C] dark:hover:border-[#534678]'
                        }`}
                      >
                        <div className="flex w-full items-start justify-between gap-2">
                          <span className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                            {scope.label}
                          </span>
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                              active
                                ? 'bg-[#6D28D9] text-white'
                                : 'bg-[#F2EEF9] text-[#5B5273] dark:bg-[#221E32] dark:text-[#BEB8D3]'
                            }`}
                          >
                            {active && <Check className="h-3 w-3" />}
                            <span>{scope.badge}</span>
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12px] leading-5 text-[#645C7A] dark:text-[#A49DB8]">
                          {scope.desc}
                        </p>
                        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-[#EFEBF7] pt-2.5 text-[11px] text-[#736B88] tabular-nums dark:border-[#262138] dark:text-[#9D95B4]">
                          <span>
                            حجم: {formatPersianNumber(scope.wordRange.min)}–
                            {formatPersianNumber(scope.wordRange.max)} واژه
                          </span>
                          <span>چکیده: ≤{formatPersianNumber(scope.abstractLimit)}</span>
                          <span dir="ltr">{scope.recommendedCitationStyle}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {tab === 'strictness' && (
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  انتخاب سطح سخت‌گیری ممیزی (۵ سطح کالیبره‌شده)
                </h3>
                <div className="space-y-2.5">
                  {STRICTNESS_LEVELS.map((lvl) => {
                    const active = draft.strictnessLevel === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraft((prev) =>
                            applyScopeAndStrictnessPreset(prev, prev.researchScope, lvl.id),
                          )
                        }
                        className={`flex w-full flex-col gap-2 rounded-2xl border p-4 text-right transition-all sm:flex-row sm:items-center sm:justify-between ${
                          active
                            ? 'border-[#6D28D9] bg-[#F6F2FF] shadow-xs dark:border-[#8B5CF6] dark:bg-[#251C3E]'
                            : 'border-[#E5E0F0] bg-white hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#13111C]'
                        }`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                              {lvl.label}
                            </span>
                            <span className="rounded-md bg-[#F2EEF9] px-2 py-0.5 text-[11px] font-semibold text-[#5B5273] dark:bg-[#241F35] dark:text-[#CBC5E0]">
                              {lvl.badge}
                            </span>
                          </div>
                          <p className="mt-1 text-[12.5px] leading-5 text-[#645C7A] dark:text-[#A49DB8]">
                            {lvl.desc}
                          </p>
                          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                            <span>سقف جمله: {formatPersianNumber(lvl.maxWordsPerSentence)} واژه</span>
                            <span>قبولی چک‌لیست: {formatPersianNumber(lvl.readinessPassScore)}٪</span>
                            <span>ادعای مطلق مجاز: {formatPersianNumber(lvl.maxAbsoluteClaims)}</span>
                            <span>جریمه لحن غیررسمی: ×{formatPersianNumber(lvl.informalPenaltyPerHit)}</span>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1 self-end sm:self-center" aria-hidden="true">
                          {[1, 2, 3, 4, 5].map((step) => (
                            <span
                              key={step}
                              className={`h-6 w-2 rounded-full transition-colors ${
                                step <= lvl.rank
                                  ? active
                                    ? 'bg-[#6D28D9] dark:bg-[#8B5CF6]'
                                    : 'bg-[#A78BFA] dark:bg-[#6D28D9]'
                                  : 'bg-[#E5E0F0] dark:bg-[#2C273F]'
                              }`}
                            />
                          ))}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="eval-discipline-select"
                    className="mb-2 block text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]"
                  >
                    حوزه تخصصی / رشته علمی
                  </label>
                  <select
                    id="eval-discipline-select"
                    value={draft.discipline}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, discipline: e.target.value as DisciplineId }))
                    }
                    className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3.5 py-2.5 text-[13px] text-[#1A1626] focus:border-[#6D28D9] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#F1EFF8]"
                  >
                    {DISCIPLINE_PRESETS.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="mb-2 block text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    رویکرد و لحن گزارش داور AI
                  </span>
                  <div className="space-y-2">
                    {REVIEW_PERSONAS.map((persona) => {
                      const active = draft.reviewPersona === persona.id;
                      return (
                        <button
                          key={persona.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() =>
                            setDraft((prev) => ({ ...prev, reviewPersona: persona.id }))
                          }
                          className={`w-full rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
                            active
                              ? 'border-[#6D28D9] bg-[#F6F2FF] dark:border-[#8B5CF6] dark:bg-[#251C3E]'
                              : 'border-[#E5E0F0] bg-white hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#13111C]'
                          }`}
                        >
                          <div className="text-[12.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                            {persona.label}
                          </div>
                          <div className="text-[11.5px] text-[#6E6682] dark:text-[#9D95B4]">
                            {persona.desc}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {tab === 'criteria' && (
            <div className="space-y-6">
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    محورهای فعال ارزیابی ({formatPersianNumber(activeCriteriaCount)} از ۹ محور)
                  </h3>
                  <button
                    type="button"
                    onClick={handleResetToPreset}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6EA] px-3 py-1.5 text-[12px] font-semibold text-[#5B5273] hover:border-[#C4B5FD] hover:text-[#4C1D95] dark:border-[#322C47] dark:text-[#C5BFD8]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>بازنشانی به پیش‌فرض</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {CRITERIA_META.map((item) => {
                    const enabled = draft.criteria[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        role="switch"
                        aria-checked={enabled}
                        onClick={() => toggleCriteria(item.key)}
                        className={`flex items-start justify-between gap-3 rounded-2xl border p-3.5 text-right transition-colors ${
                          enabled
                            ? 'border-[#C4B5FD] bg-[#F8F5FF] dark:border-[#6D28D9]/70 dark:bg-[#221A38]'
                            : 'border-[#E5E0F0] bg-white opacity-75 hover:opacity-100 dark:border-[#2C273F] dark:bg-[#13111C]'
                        }`}
                      >
                        <div>
                          <div className="text-[13px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                            {item.label}
                          </div>
                          <div className="mt-0.5 text-[11.5px] leading-5 text-[#6E6682] dark:text-[#9D95B4]">
                            {item.desc}
                          </div>
                        </div>
                        <span
                          className={`mt-0.5 flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                            enabled ? 'justify-start bg-[#6D28D9]' : 'justify-end bg-[#D4CEDF] dark:bg-[#3A3350]'
                          }`}
                          aria-hidden="true"
                        >
                          <span className="h-4 w-4 rounded-full bg-white shadow-xs" />
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-[#E5E0F0] bg-[#FAF9FD] p-4 sm:p-5 dark:border-[#2C273F] dark:bg-[#13111C]">
                <div className="mb-4 flex items-center justify-between gap-2">
                  <h3 className="text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    آستانه‌های عددی سفارشی
                  </h3>
                  {draft.hasCustomThresholds && (
                    <span className="rounded-md bg-[#F3EFFE] px-2 py-0.5 text-[11px] font-semibold text-[#4C1D95] dark:bg-[#2C204C] dark:text-[#DDD6FE]">
                      سفارشی‌شده
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <ThresholdNumberField
                    id="th-min-words"
                    label="حداقل واژگان پژوهش"
                    value={draft.thresholds.minWordCount}
                    min={100}
                    max={80000}
                    step={100}
                    onChange={(v) => updateThreshold('minWordCount', v)}
                  />
                  <ThresholdNumberField
                    id="th-max-words"
                    label="حداکثر واژگان پژوهش"
                    value={draft.thresholds.maxWordCount}
                    min={300}
                    max={120000}
                    step={100}
                    onChange={(v) => updateThreshold('maxWordCount', v)}
                  />
                  <ThresholdNumberField
                    id="th-abstract-max"
                    label="سقف واژگان چکیده"
                    value={draft.thresholds.abstractMaxWords}
                    min={50}
                    max={1000}
                    step={10}
                    onChange={(v) => updateThreshold('abstractMaxWords', v)}
                  />
                  <ThresholdNumberField
                    id="th-sentence-max"
                    label="حداکثر واژه در هر جمله"
                    value={draft.thresholds.maxWordsPerSentence}
                    min={14}
                    max={70}
                    step={1}
                    onChange={(v) => updateThreshold('maxWordsPerSentence', v)}
                  />
                  <ThresholdNumberField
                    id="th-min-kw"
                    label="حداقل کلیدواژه"
                    value={draft.thresholds.minKeywords}
                    min={1}
                    max={10}
                    step={1}
                    onChange={(v) => updateThreshold('minKeywords', v)}
                  />
                  <ThresholdNumberField
                    id="th-max-kw"
                    label="حداکثر کلیدواژه"
                    value={draft.thresholds.maxKeywords}
                    min={2}
                    max={15}
                    step={1}
                    onChange={(v) => updateThreshold('maxKeywords', v)}
                  />
                  <ThresholdNumberField
                    id="th-max-abs"
                    label="سقف ادعای مطلق مجاز"
                    value={draft.thresholds.maxAbsoluteClaims}
                    min={0}
                    max={15}
                    step={1}
                    onChange={(v) => updateThreshold('maxAbsoluteClaims', v)}
                  />
                  <ThresholdNumberField
                    id="th-min-hedge"
                    label="حداقل احتیاط علمی (Hedging)"
                    value={draft.thresholds.minHedgingCount}
                    min={0}
                    max={15}
                    step={1}
                    onChange={(v) => updateThreshold('minHedgingCount', v)}
                  />
                  <ThresholdNumberField
                    id="th-pass-score"
                    label="حد نصاب قبولی چک‌لیست (٪)"
                    value={draft.thresholds.readinessPassScore}
                    min={30}
                    max={100}
                    step={1}
                    onChange={(v) => updateThreshold('readinessPassScore', v)}
                  />
                </div>
              </div>
            </div>
          )}

          {tab === 'language' && (
            <div className="space-y-6">
              <div>
                <h3 className="mb-3 flex items-center gap-2 text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  <FileCheck2 className="h-4.5 w-4.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
                  <span>استاندارد بین‌المللی گزارش‌دهی (Reporting Guideline)</span>
                </h3>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {REPORTING_GUIDELINES.map((g) => {
                    const active = draft.reportingGuideline === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            reportingGuideline: g.id,
                            criteria: {
                              ...prev.criteria,
                              checkReportingGuideline: g.id !== 'none',
                            },
                          }))
                        }
                        className={`rounded-2xl border p-3.5 text-right transition-all ${
                          active
                            ? 'border-[#6D28D9] bg-[#F6F2FF] shadow-xs dark:border-[#8B5CF6] dark:bg-[#251C3E]'
                            : 'border-[#E5E0F0] bg-white hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#13111C]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[13px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                            {g.code}
                          </span>
                          {active && <Check className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />}
                        </div>
                        <div className="mt-1 text-[11.5px] font-medium text-[#4E4764] dark:text-[#CFC9E2]">
                          {g.label}
                        </div>
                        <p className="mt-1 text-[11px] leading-5 text-[#736B88] dark:text-[#9D95B4]">
                          {g.applicableHint}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <span className="mb-2 block text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    زبان هدف نگارش و گزارش داوری
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'fa', label: 'فارسی' },
                        { id: 'en', label: 'انگلیسی' },
                        { id: 'bilingual', label: 'دوزبانه' },
                      ] as const
                    ).map((l) => {
                      const active = draft.language === l.id;
                      return (
                        <button
                          key={l.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft((prev) => ({ ...prev, language: l.id }))}
                          className={`rounded-xl border py-2.5 text-[12.5px] font-semibold transition-colors ${
                            active
                              ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                              : 'border-[#DFD9ED] bg-white text-[#4E4861] hover:bg-[#FAF9FD] dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]'
                          }`}
                        >
                          {l.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="mb-2 block text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    قاعده یکدستی ارقام عددی
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'persian', label: 'ارقام فارسی' },
                        { id: 'latin', label: 'ارقام لاتین' },
                        { id: 'flexible', label: 'آزاد' },
                      ] as const
                    ).map((d) => {
                      const active = draft.digitStyle === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setDraft((prev) => ({ ...prev, digitStyle: d.id }))}
                          className={`rounded-xl border py-2.5 text-[12.5px] font-semibold transition-colors ${
                            active
                              ? 'border-[#6D28D9] bg-[#6D28D9] text-white'
                              : 'border-[#DFD9ED] bg-white text-[#4E4861] hover:bg-[#FAF9FD] dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]'
                          }`}
                        >
                          {d.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label
                  htmlFor="eval-custom-notes"
                  className="mb-2 block text-[13.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]"
                >
                  تاکیدات و یادداشت‌های اختصاصی برای داور و اصلاحگر هوش مصنوعی
                </label>
                <textarea
                  id="eval-custom-notes"
                  rows={3}
                  maxLength={600}
                  value={draft.customNotes}
                  onChange={(e) => setDraft((prev) => ({ ...prev, customNotes: e.target.value }))}
                  placeholder="مثال: تمرکز ویژه روی اعتبار بیرونی، تناسب فرضیه سوم با آزمون آماری و پرهیز از ترجمه‌زدگی..."
                  className="w-full rounded-2xl border border-[#DFD9ED] bg-[#FAF9FD] p-3.5 text-[13px] leading-6 text-[#1A1626] placeholder:text-[#8E87A3] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#F1EFF8]"
                />
                <div className="mt-1 text-left text-[11px] text-[#8E87A3] tabular-nums">
                  {formatPersianNumber(draft.customNotes.length)} / ۶۰۰ کاراکتر
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Footer Summary */}
        <div className="flex flex-col gap-3 border-t border-[#EFEBF7] bg-[#FAF9FD] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 dark:border-[#28233A] dark:bg-[#14111E]">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#5C5570] dark:text-[#B8B1CD]">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
              <Sparkles className="h-3.5 w-3.5 text-[#6D28D9] dark:text-[#C4B5FD]" />
              <span>{activeScope.shortLabel}</span>
            </span>
            <span>سطح: {activeStrictness.shortLabel}</span>
            <span>استاندارد: {activeGuideline.code}</span>
            <span className="font-semibold text-[#6D28D9] tabular-nums dark:text-[#C4B5FD]">
              شاخص سخت‌گیری: {formatPersianNumber(rigorIndex)}٪
            </span>
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-[#DCD6EA] bg-white px-4 py-2.5 text-[12.5px] font-semibold text-[#4E4764] hover:bg-[#F2EEF9] dark:border-[#322C47] dark:bg-[#191625] dark:text-[#CFC9E2]"
            >
              انصراف
            </button>
            <button
              type="button"
              onClick={() => {
                onSave(draft);
                onClose();
              }}
              className="rounded-xl bg-[#6D28D9] px-5 py-2.5 text-[12.5px] font-semibold text-white shadow-xs transition-colors hover:bg-[#5B21B6]"
            >
              ذخیره و اعمال تنظیمات
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ThresholdNumberField({
  id,
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-[12px] font-semibold text-[#4E4764] dark:text-[#C8C2DC]"
      >
        {label}
      </label>
      <input
        id={id}
        type="number"
        dir="ltr"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const parsed = Number(e.target.value);
          if (!Number.isNaN(parsed)) {
            onChange(Math.min(max, Math.max(min, parsed)));
          }
        }}
        className="w-full rounded-xl border border-[#DFD9ED] bg-white px-3 py-2 text-center text-[13px] font-semibold text-[#1A1626] tabular-nums focus:border-[#6D28D9] focus:outline-none dark:border-[#2F2A42] dark:bg-[#171422] dark:text-[#F1EFF8]"
      />
    </div>
  );
}
