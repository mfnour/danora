import { useMemo, useState } from 'react';
import {
  BookOpen,
  ExternalLink,
  FileText,
  Filter,
  LayoutGrid,
  List,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Table,
  Trash2,
} from 'lucide-react';
import type {
  AcademicLevelProfile,
  ArticleFormatProfile,
  ArticleTypeProfile,
  JournalProfile,
  ModelTierId,
} from '../types';
import { createId, formatPersianNumber } from '../utils/articleLogic';
import { ModelClassificationTable } from './ModelClassificationTable';

interface JournalsViewProps {
  journals: JournalProfile[];
  formats: ArticleFormatProfile[];
  levels: AcademicLevelProfile[];
  articleTypes: ArticleTypeProfile[];
  onSaveJournal: (journal: JournalProfile) => void;
  onDeleteJournal: (id: string) => void;
  onSaveFormat: (format: ArticleFormatProfile) => void;
  onDeleteFormat: (id: string) => void;
  onSaveLevel: (level: AcademicLevelProfile) => void;
  onDeleteLevel: (id: string) => void;
  onSaveArticleType: (type: ArticleTypeProfile) => void;
  onDeleteArticleType: (id: string) => void;
  onUseJournalInChat: (journalId: string) => void;
  onUseModelInChat?: (modelId: ModelTierId) => void;
  onUseAutoModelInChat?: () => void;
  maxAllowedPowerRank?: 1 | 2 | 3 | 4 | 5;
  onUpgradePlan?: () => void;
}

type TabId = 'journals' | 'formats' | 'levels' | 'types';

export function JournalsView({
  journals,
  formats,
  levels,
  articleTypes,
  onSaveJournal,
  onDeleteJournal,
  onSaveFormat,
  onDeleteFormat,
  onSaveLevel,
  onDeleteLevel,
  onSaveArticleType,
  onDeleteArticleType,
  onUseJournalInChat,
  onUseModelInChat,
  onUseAutoModelInChat,
  maxAllowedPowerRank,
  onUpgradePlan,
}: JournalsViewProps) {
  const [tab, setTab] = useState<TabId>('journals');
  const [search, setSearch] = useState('');
  const [disciplineFilter, setDisciplineFilter] = useState<string>('all');
  const [publisherFilter, setPublisherFilter] = useState<string>('all');
  const [citationFilter, setCitationFilter] = useState<string>('all');
  const [layoutMode, setLayoutMode] = useState<'grid' | 'rows' | 'table'>('grid');

  // Master Prompt Preview Modal state
  const [previewJournal, setPreviewJournal] = useState<JournalProfile | null>(null);

  // Journal form state
  const [showJournalForm, setShowJournalForm] = useState(false);
  const [editingJournalId, setEditingJournalId] = useState<string | null>(null);
  const [jName, setJName] = useState('');
  const [jPublisher, setJPublisher] = useState('');
  const [jDiscipline, setJDiscipline] = useState('');
  const [jCitation, setJCitation] = useState('');
  const [jWordLimit, setJWordLimit] = useState('');
  const [jAbstractLimit, setJAbstractLimit] = useState('');
  const [jSections, setJSections] = useState('');
  const [jConstraints, setJConstraints] = useState('');
  const [jTemplate, setJTemplate] = useState('');

  // Simple CRUD forms for Format / Level / Type
  const [showFormatForm, setShowFormatForm] = useState(false);
  const [fName, setFName] = useState('');
  const [fStructure, setFStructure] = useState('');
  const [fDesc, setFDesc] = useState('');

  const [showLevelForm, setShowLevelForm] = useState(false);
  const [lName, setLName] = useState('');
  const [lTone, setLTone] = useState('');
  const [lRigor, setLRigor] = useState('');

  const [showTypeForm, setShowTypeForm] = useState(false);
  const [tName, setTName] = useState('');
  const [tPurpose, setTPurpose] = useState('');
  const [tSections, setTSections] = useState('');

  const openEditJournal = (j: JournalProfile) => {
    setEditingJournalId(j.id);
    setJName(j.name);
    setJPublisher(j.publisher);
    setJDiscipline(j.discipline);
    setJCitation(j.citationStyle);
    setJWordLimit(String(j.wordLimit));
    setJAbstractLimit(String(j.abstractWordLimit));
    setJSections(j.sections.join('، '));
    setJConstraints(j.constraints);
    setJTemplate(j.template);
    setShowJournalForm(true);
  };

  const resetJournalForm = () => {
    setEditingJournalId(null);
    setJName('');
    setJPublisher('');
    setJDiscipline('');
    setJCitation('');
    setJWordLimit('');
    setJAbstractLimit('');
    setJSections('');
    setJConstraints('');
    setJTemplate('');
    setShowJournalForm(false);
  };

  const submitJournal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!jName.trim()) return;
    const sectionsArr = jSections
      .split(/[،,]/)
      .map((s) => s.trim())
      .filter(Boolean);
    onSaveJournal({
      id: editingJournalId || createId('journal'),
      name: jName.trim(),
      publisher: jPublisher.trim(),
      discipline: jDiscipline.trim(),
      citationStyle: jCitation.trim(),
      wordLimit: Math.max(0, Number(jWordLimit) || 0),
      abstractWordLimit: Math.max(0, Number(jAbstractLimit) || 0),
      sections: sectionsArr,
      constraints: jConstraints.trim(),
      template: jTemplate.trim(),
    });
    resetJournalForm();
  };

  const submitFormat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fName.trim()) return;
    onSaveFormat({
      id: createId('fmt'),
      name: fName.trim(),
      structure: fStructure.trim(),
      description: fDesc.trim(),
    });
    setFName('');
    setFStructure('');
    setFDesc('');
    setShowFormatForm(false);
  };

  const submitLevel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!lName.trim()) return;
    onSaveLevel({
      id: createId('lvl'),
      name: lName.trim(),
      toneGuideline: lTone.trim(),
      rigorNote: lRigor.trim(),
    });
    setLName('');
    setLTone('');
    setLRigor('');
    setShowLevelForm(false);
  };

  const submitType = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tName.trim()) return;
    onSaveArticleType({
      id: createId('type'),
      name: tName.trim(),
      purpose: tPurpose.trim(),
      recommendedSections: tSections
        .split(/[،,]/)
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setTName('');
    setTPurpose('');
    setTSections('');
    setShowTypeForm(false);
  };

  const disciplines = useMemo(
    () => Array.from(new Set(journals.map((j) => j.discipline).filter(Boolean))).sort(),
    [journals],
  );

  const publishers = useMemo(
    () => Array.from(new Set(journals.map((j) => j.publisher).filter(Boolean))).sort(),
    [journals],
  );

  const citationStyles = useMemo(
    () => Array.from(new Set(journals.map((j) => j.citationStyle).filter(Boolean))).sort(),
    [journals],
  );

  const q = search.trim().toLowerCase();
  const filteredJournals = journals.filter((j) => {
    if (disciplineFilter !== 'all' && j.discipline !== disciplineFilter) return false;
    if (publisherFilter !== 'all' && j.publisher !== publisherFilter) return false;
    if (citationFilter !== 'all' && j.citationStyle !== citationFilter) return false;
    if (!q) return true;
    return (
      j.name.toLowerCase().includes(q) ||
      j.discipline.toLowerCase().includes(q) ||
      j.publisher.toLowerCase().includes(q) ||
      j.citationStyle.toLowerCase().includes(q) ||
      j.constraints.toLowerCase().includes(q)
    );
  });

  const filteredFormats = formats.filter(
    (f) =>
      !q ||
      f.name.toLowerCase().includes(q) ||
      f.structure.toLowerCase().includes(q) ||
      f.description.toLowerCase().includes(q),
  );

  const filteredLevels = levels.filter(
    (l) =>
      !q ||
      l.name.toLowerCase().includes(q) ||
      l.toneGuideline.toLowerCase().includes(q) ||
      l.rigorNote.toLowerCase().includes(q),
  );

  const filteredTypes = articleTypes.filter(
    (t) =>
      !q ||
      t.name.toLowerCase().includes(q) ||
      t.purpose.toLowerCase().includes(q) ||
      t.recommendedSections.some((s) => s.toLowerCase().includes(q)),
  );

  return (
    <div className="mx-auto max-w-[1240px] px-4 py-8 sm:px-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C0F3B] via-[#14082B] to-[#0A0416] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/15 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-violet-200 backdrop-blur-md">
              <BookOpen className="h-3.5 w-3.5 text-violet-300" />
              <span>مخزن استاندارد و قالب‌های ناشران معتبر بین‌المللی (Elsevier, Springer, IEEE...)</span>
            </div>
            <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
              مجلات، فرمت‌ها و چارچوب‌های تخصصی نگارش
            </h1>
            <p className="max-w-[720px] text-[13.5px] leading-relaxed text-violet-100/80">
              انتخاب دقیق مجله هدف، اعمال خودکار محدودیت‌های واژگان، ساختار IMRAD، سبک ارجاع‌دهی (APA/IEEE/Vancouver) و مستر پرامپت‌های تخصصی داوری برای چاپ قطعی در مجلات ISI و علمی‌پژوهشی.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              if (tab === 'journals') {
                resetJournalForm();
                setShowJournalForm(true);
              } else if (tab === 'formats') {
                setShowFormatForm((v) => !v);
              } else if (tab === 'levels') {
                setShowLevelForm((v) => !v);
              } else {
                setShowTypeForm((v) => !v);
              }
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-white px-5 py-3 text-[13.5px] font-bold text-[#3B157A] shadow-lg transition-all hover:bg-violet-50 shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>
              {tab === 'journals'
                ? 'افزودن مجله جدید'
                : tab === 'formats'
                  ? 'افزودن فرمت'
                  : tab === 'levels'
                    ? 'افزودن سطح'
                    : 'افزودن مدل مقاله'}
            </span>
          </button>
        </div>
      </section>

      {/* Segmented tabs + Filter & Layout Toolbar */}
      <div className="mt-8 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div
            role="tablist"
            aria-label="بخش‌های مجلات و قالب‌ها"
            className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-[#F2EEF9] p-1 dark:bg-[#1E1A2C]"
          >
            {(
              [
                { id: 'journals', label: 'مجلات علمی', count: journals.length },
                { id: 'formats', label: 'فرمت‌ها', count: formats.length },
                { id: 'levels', label: 'سطوح علمی', count: levels.length },
                { id: 'types', label: 'مدل‌های مقاله', count: articleTypes.length },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-lg px-3.5 py-2 text-[12.5px] font-semibold whitespace-nowrap transition-colors ${
                  tab === t.id
                    ? 'bg-white text-[#4C1D95] shadow-xs dark:bg-[#2F264A] dark:text-[#EDE9FE]'
                    : 'text-[#5C5570] hover:text-[#1D192B] dark:text-[#A69FBB]'
                }`}
              >
                <span>{t.label}</span>
                <span className="mr-1.5 text-[11.5px] opacity-75 tabular-nums">
                  ({formatPersianNumber(t.count)})
                </span>
              </button>
            ))}
          </div>

          {/* Layout switcher for Journals tab */}
          {tab === 'journals' && (
            <div
              role="tablist"
              aria-label="انتخاب نوع نمایش مجلات"
              className="inline-flex items-center gap-1 rounded-xl bg-[#F2EEF9] p-1 dark:bg-[#1E1A2C]"
            >
              {(
                [
                  { id: 'grid', label: 'کارتی', icon: LayoutGrid },
                  { id: 'rows', label: 'سطری', icon: List },
                  { id: 'table', label: 'جدولی', icon: Table },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = layoutMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setLayoutMode(m.id)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-white text-[#4C1D95] shadow-xs dark:bg-[#2F264A] dark:text-[#EDE9FE]'
                        : 'text-[#5C5570] hover:text-[#1D192B] dark:text-[#A69FBB]'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Filters bar */}
        {tab === 'journals' && (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-3.5 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
            <div className="relative min-w-[220px] flex-1 max-w-[320px]">
              <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7B7491]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجوی نام مجله، ناشر یا ضوابط..."
                aria-label="جستجوی مجلات"
                className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3.5 py-2 pr-9 text-[12.5px] text-[#1D192B] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#F1EFF8]"
              />
            </div>

            <select
              value={disciplineFilter}
              onChange={(e) => setDisciplineFilter(e.target.value)}
              aria-label="فیلتر حوزه علمی"
              className="rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3 py-2 text-[12.5px] text-[#4E4861] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]"
            >
              <option value="all">همه حوزه‌های علمی ({formatPersianNumber(journals.length)})</option>
              {disciplines.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>

            <select
              value={publisherFilter}
              onChange={(e) => setPublisherFilter(e.target.value)}
              aria-label="فیلتر ناشر"
              className="rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3 py-2 text-[12.5px] text-[#4E4861] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]"
            >
              <option value="all">همه ناشران (Elsevier, Springer...)</option>
              {publishers.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={citationFilter}
              onChange={(e) => setCitationFilter(e.target.value)}
              aria-label="فیلتر سبک ارجاع‌دهی"
              className="rounded-xl border border-[#DFD9ED] bg-[#FAF8FE] px-3 py-2 text-[12.5px] text-[#4E4861] focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#C8C2DC]"
            >
              <option value="all">همه سبک‌های ارجاع (APA, IEEE...)</option>
              {citationStyles.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* JOURNALS TAB */}
      {tab === 'journals' && (
        <>
          {showJournalForm && (
            <form
              onSubmit={submitJournal}
              className="mt-6 mb-6 rounded-3xl border border-[#E4DFEF] bg-white p-6 shadow-md dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <h2 className="mb-4 text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                {editingJournalId ? 'ویرایش مشخصات و ضوابط مجله' : 'تعریف مجله علمی جدید'}
              </h2>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    نام مجله *
                  </label>
                  <input
                    required
                    value={jName}
                    onChange={(e) => setJName(e.target.value)}
                    placeholder="مثال: Nature / IEEE Access"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    ناشر
                  </label>
                  <input
                    value={jPublisher}
                    onChange={(e) => setJPublisher(e.target.value)}
                    placeholder="Elsevier / Springer / IEEE"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    حوزه علمی
                  </label>
                  <input
                    value={jDiscipline}
                    onChange={(e) => setJDiscipline(e.target.value)}
                    placeholder="هوش مصنوعی، پزشکی، مدیریت..."
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    شیوه ارجاع‌دهی
                  </label>
                  <input
                    value={jCitation}
                    onChange={(e) => setJCitation(e.target.value)}
                    placeholder="APA 7th / IEEE / Vancouver"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    سقف کل کلمات
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={jWordLimit}
                    onChange={(e) => setJWordLimit(e.target.value)}
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] tabular-nums focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    سقف کلمات چکیده
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={jAbstractLimit}
                    onChange={(e) => setJAbstractLimit(e.target.value)}
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] tabular-nums focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    بخش‌های الزامی ساختار مقاله (با ویرگول جدا کنید)
                  </label>
                  <input
                    value={jSections}
                    onChange={(e) => setJSections(e.target.value)}
                    placeholder="چکیده, مقدمه, روش‌شناسی, نتایج, بحث, منابع"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    محدودیت‌ها و ضوابط داوری
                  </label>
                  <input
                    value={jConstraints}
                    onChange={(e) => setJConstraints(e.target.value)}
                    placeholder="محدودیت شکل و جدول، ساختار چکیده، نکات برجسته (Highlights)..."
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
                <div className="sm:col-span-2 lg:col-span-3">
                  <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                    تمپلیت ساختار و مستر پرامپت (Markdown)
                  </label>
                  <textarea
                    rows={5}
                    value={jTemplate}
                    onChange={(e) => setJTemplate(e.target.value)}
                    placeholder="# Abstract\n\n## Introduction\n..."
                    className="w-full rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] leading-6 focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>
              </div>
              <div className="mt-5 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={resetJournalForm}
                  className="rounded-xl px-4 py-2 text-[13px] font-medium text-[#5C5570] hover:bg-[#F3EFFB] dark:text-[#A9A2BD]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  {editingJournalId ? 'ذخیره تغییرات' : 'ثبت و ذخیره مجله'}
                </button>
              </div>
            </form>
          )}

          {/* GRID LAYOUT */}
          {layoutMode === 'grid' && (
            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {filteredJournals.map((j) => (
                <div
                  key={j.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-xs transition-all hover:border-[#C4B5FD] hover:shadow-md dark:border-[#2C273F] dark:bg-[#171422]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="rounded-lg bg-[#F3EEFD] px-2.5 py-1 font-mono text-[11px] font-bold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                        {j.publisher || 'ناشر بین‌المللی'}
                      </span>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setPreviewJournal(j)}
                          title="مشاهده مستر پرامپت و جزئیات"
                          className="rounded-lg p-1.5 text-[#706885] hover:bg-[#F3EFFB] hover:text-[#5B21B6] dark:hover:bg-[#241E38]"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditJournal(j)}
                          aria-label={`ویرایش ${j.name}`}
                          className="rounded-lg p-1.5 text-[#706885] hover:bg-[#F3EFFB] hover:text-[#5B21B6] dark:hover:bg-[#241E38]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteJournal(j.id)}
                          aria-label={`حذف ${j.name}`}
                          className="rounded-lg p-1.5 text-[#706885] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <h3 className="mt-3 text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                      {j.name}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                      {j.discipline && <span>حوزه: {j.discipline}</span>}
                      {j.citationStyle && (
                        <>
                          <span>·</span>
                          <span className="font-semibold text-[#5B21B6] dark:text-[#C4B5FD]">
                            ارجاع: {j.citationStyle}
                          </span>
                        </>
                      )}
                    </div>

                    {(j.wordLimit > 0 || j.abstractWordLimit > 0) && (
                      <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#F2EEF9] pt-3 text-[12px] tabular-nums text-[#4E4764] dark:border-[#252036] dark:text-[#C5BFD9]">
                        {j.wordLimit > 0 && (
                          <span>سقف مقاله: {formatPersianNumber(j.wordLimit)} واژه</span>
                        )}
                        {j.abstractWordLimit > 0 && (
                          <span>چکیده: {formatPersianNumber(j.abstractWordLimit)} واژه</span>
                        )}
                      </div>
                    )}

                    {j.sections.length > 0 && (
                      <p className="mt-2 text-[12px] leading-6 text-[#5E5773] dark:text-[#AAA3BF] truncate">
                        <strong className="font-semibold text-[#3B344F] dark:text-[#DFDBF0]">
                          ساختار:{' '}
                        </strong>
                        {j.sections.join(' ← ')}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#F2EEF9] flex items-center justify-between gap-2 dark:border-[#252036]">
                    <button
                      type="button"
                      onClick={() => setPreviewJournal(j)}
                      className="text-[12px] font-semibold text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                    >
                      جزئیات و پرامپت
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseJournalInChat(j.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
                    >
                      <MessageSquarePlus className="h-3.5 w-3.5" />
                      <span>شروع گفت‌وگو</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* ROW LIST LAYOUT */}
          {layoutMode === 'rows' && (
            <div className="mt-6 space-y-3">
              {filteredJournals.map((j) => (
                <div
                  key={j.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0F0] bg-white px-5 py-4 shadow-xs transition-colors hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#171422]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-violet-50 text-[#6D28D9] dark:bg-violet-950/40 dark:text-violet-300">
                      <BookOpen className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                          {j.name}
                        </h3>
                        <span className="rounded-md bg-[#F3EEFD] px-2 py-0.5 text-[11px] font-semibold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                          {j.publisher || 'ناشر بین‌المللی'}
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                        <span>حوزه: {j.discipline || 'عمومی'}</span>
                        <span>·</span>
                        <span>سبک ارجاع: {j.citationStyle || 'APA'}</span>
                        <span>·</span>
                        <span className="tabular-nums">سقف: {formatPersianNumber(j.wordLimit || 6000)} واژه</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewJournal(j)}
                      className="rounded-xl border border-[#DFD9ED] bg-white px-3.5 py-2 text-[12px] font-medium text-[#4C1D95] hover:bg-[#F4F0FE] dark:border-[#342E4B] dark:bg-[#1C1829] dark:text-[#DDD6FE]"
                    >
                      مشاهده پرامپت
                    </button>
                    <button
                      type="button"
                      onClick={() => onUseJournalInChat(j.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-4 py-2 text-[12px] font-semibold text-white hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
                    >
                      <span>شروع گفت‌وگو</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TABLE VIEW LAYOUT */}
          {layoutMode === 'table' && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
              <div className="overflow-x-auto">
                <table className="w-full text-right text-[12.5px]">
                  <thead className="border-b border-[#ECE7F4] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
                    <tr>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">نام مجله</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">ناشر</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">حوزه علمی</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">سبک ارجاع</th>
                      <th className="px-4 py-3 font-semibold whitespace-nowrap">سقف واژگان</th>
                      <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">اقدام</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
                    {filteredJournals.map((j) => (
                      <tr key={j.id} className="hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E] transition-colors">
                        <td className="px-4 py-3 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                          {j.name}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="rounded-md bg-[#F3EEFD] px-2.5 py-1 text-[11.5px] font-semibold text-[#6D28D9] dark:bg-[#282042] dark:text-[#C4B5FD]">
                            {j.publisher || 'ناشر'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-[#554E6A] dark:text-[#B9B2CE]">{j.discipline}</td>
                        <td className="px-4 py-3 font-mono text-[#5B21B6] dark:text-[#C4B5FD]">{j.citationStyle}</td>
                        <td className="px-4 py-3 tabular-nums text-[#3B344F] dark:text-[#DFDBF0]">
                          {formatPersianNumber(j.wordLimit)}
                        </td>
                        <td className="px-4 py-3 text-left whitespace-nowrap space-x-1 space-x-reverse">
                          <button
                            type="button"
                            onClick={() => setPreviewJournal(j)}
                            className="rounded-lg border border-[#D7CBF9] bg-[#F5F1FE] px-2.5 py-1.5 text-[11px] font-medium text-[#5B21B6] hover:bg-[#EAE1FC] dark:border-[#4F3991] dark:bg-[#281F44] dark:text-[#DDD6FE]"
                          >
                            جزئیات
                          </button>
                          <button
                            type="button"
                            onClick={() => onUseJournalInChat(j.id)}
                            className="rounded-lg bg-[#6D28D9] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#5B21B6]"
                          >
                            شروع
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {filteredJournals.length === 0 && (
            <div className="mt-6 rounded-2xl border border-[#E5E0F0] bg-white px-6 py-12 text-center text-[13.5px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#9D95B4]">
              {journals.length === 0
                ? 'هنوز مجله‌ای ثبت نشده است.'
                : 'مجله‌ای مطابق با فیلترهای جستجوی شما یافت نشد.'}
            </div>
          )}
        </>
      )}

      {/* FORMATS TAB */}
      {tab === 'formats' && (
        <>
          {showFormatForm && (
            <form
              onSubmit={submitFormat}
              className="mt-6 mb-6 grid grid-cols-1 gap-3 rounded-3xl border border-[#E4DFEF] bg-white p-6 shadow-md sm:grid-cols-3 dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <input
                required
                value={fName}
                onChange={(e) => setFName(e.target.value)}
                placeholder="نام فرمت"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={fStructure}
                onChange={(e) => setFStructure(e.target.value)}
                placeholder="توالی بخش‌ها"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={fDesc}
                onChange={(e) => setFDesc(e.target.value)}
                placeholder="توضیح کاربرد"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowFormatForm(false)}
                  className="rounded-xl px-3.5 py-2 text-[13px] text-[#5C5570]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  ثبت فرمت
                </button>
              </div>
            </form>
          )}
          <div className="mt-6 divide-y divide-[#ECE7F4] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
            {filteredFormats.map((f) => (
              <div key={f.id} className="flex items-start justify-between gap-4 px-5 py-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                    {f.name}
                  </h3>
                  {f.structure && (
                    <p className="mt-1 text-[12.5px] text-[#6D28D9] dark:text-[#C4B5FD]">
                      {f.structure}
                    </p>
                  )}
                  {f.description && (
                    <p className="mt-0.5 text-[12.5px] text-[#6B6480] dark:text-[#9F98B4]">
                      {f.description}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteFormat(f.id)}
                  aria-label={`حذف فرمت ${f.name}`}
                  className="rounded-lg p-1.5 text-[#7A7390] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {filteredFormats.length === 0 && (
            <div className="mt-6 rounded-2xl border border-[#E5E0F0] bg-white px-6 py-10 text-center text-[13.5px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#9D95B4]">
              {formats.length === 0 ? 'هنوز فرمتی ثبت نشده است.' : 'فرمتی مطابق جستجو یافت نشد.'}
            </div>
          )}
        </>
      )}

      {/* LEVELS TAB */}
      {tab === 'levels' && (
        <>
          {showLevelForm && (
            <form
              onSubmit={submitLevel}
              className="mt-6 mb-6 grid grid-cols-1 gap-3 rounded-3xl border border-[#E4DFEF] bg-white p-6 shadow-md sm:grid-cols-3 dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <input
                required
                value={lName}
                onChange={(e) => setLName(e.target.value)}
                placeholder="عنوان سطح علمی"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={lTone}
                onChange={(e) => setLTone(e.target.value)}
                placeholder="راهنمای لحن"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={lRigor}
                onChange={(e) => setLRigor(e.target.value)}
                placeholder="معیار دقت و سخت‌گیری"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <div className="sm:col-span-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowLevelForm(false)}
                  className="rounded-xl px-3.5 py-2 text-[13px] text-[#5C5570]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  ثبت سطح
                </button>
              </div>
            </form>
          )}
          <div className="mt-6 divide-y divide-[#ECE7F4] overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:divide-[#262236] dark:border-[#2C273F] dark:bg-[#171422]">
            {filteredLevels.map((l) => (
              <div key={l.id} className="flex items-start justify-between gap-4 px-5 py-4">
                <div>
                  <h3 className="text-[15px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                    {l.name}
                  </h3>
                  {l.toneGuideline && (
                    <p className="mt-1 text-[12.5px] text-[#57506B] dark:text-[#BDB6D1]">
                      {l.toneGuideline}
                    </p>
                  )}
                  {l.rigorNote && (
                    <p className="mt-0.5 text-[12.5px] text-[#756D8A] dark:text-[#9890AE]">
                      {l.rigorNote}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteLevel(l.id)}
                  aria-label={`حذف سطح ${l.name}`}
                  className="rounded-lg p-1.5 text-[#7A7390] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {filteredLevels.length === 0 && (
            <div className="mt-6 rounded-2xl border border-[#E5E0F0] bg-white px-6 py-10 text-center text-[13.5px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#181524] dark:text-[#9D95B4]">
              {levels.length === 0 ? 'هنوز سطح علمی ثبت نشده است.' : 'سطح علمی مطابق جستجو یافت نشد.'}
            </div>
          )}

          {/* Model Intelligence & Power Classification Matrix */}
          <div className="mt-10 space-y-3">
            <div>
              <h2 className="text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                طبقه‌بندی مدل‌های هوش مصنوعی بر اساس شدت پردازش و دقت علمی
              </h2>
              <p className="mt-1 text-[12.5px] text-[#6B6480] dark:text-[#9D95B4]">
                هرچه سطح عددی بالاتر باشد، مدل هوشمندتر، دقیق‌تر و برای تحلیل‌های پیچیده‌تر مناسب‌تر است.
              </p>
            </div>
            <ModelClassificationTable
              variant="full"
              actionLabel="شروع گفت‌وگو"
              maxAllowedPowerRank={maxAllowedPowerRank}
              onUpgradePlan={onUpgradePlan}
              onSelectAutoMode={onUseAutoModelInChat}
              onSelectModel={(modelId) => {
                if (onUseModelInChat) onUseModelInChat(modelId);
              }}
            />
          </div>
        </>
      )}

      {/* ARTICLE TYPES TAB */}
      {tab === 'types' && (
        <>
          {showTypeForm && (
            <form
              onSubmit={submitType}
              className="mt-6 mb-6 grid grid-cols-1 gap-3 rounded-3xl border border-[#E4DFEF] bg-white p-6 shadow-md sm:grid-cols-2 dark:border-[#2C273F] dark:bg-[#171422]"
            >
              <input
                required
                value={tName}
                onChange={(e) => setTName(e.target.value)}
                placeholder="نام مدل یا نوع مقاله"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={tPurpose}
                onChange={(e) => setTPurpose(e.target.value)}
                placeholder="هدف اصلی این نوع مقاله"
                className="rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <input
                value={tSections}
                onChange={(e) => setTSections(e.target.value)}
                placeholder="بخش‌های پیشنهادی (با ویرگول)"
                className="sm:col-span-2 rounded-xl border border-[#DBD5E9] bg-white px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
              />
              <div className="sm:col-span-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowTypeForm(false)}
                  className="rounded-xl px-3.5 py-2 text-[13px] text-[#5C5570]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-4 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
                >
                  ثبت مدل مقاله
                </button>
              </div>
            </form>
          )}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            {filteredTypes.map((t) => (
              <div
                key={t.id}
                className="flex items-start justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#181524]"
              >
                <div>
                  <h3 className="text-[15px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                    {t.name}
                  </h3>
                  {t.purpose && (
                    <p className="mt-1 text-[12.5px] text-[#665F7B] dark:text-[#A9A2BD]">
                      {t.purpose}
                    </p>
                  )}
                  <p className="mt-1.5 text-[12px] text-[#7D7592] dark:text-[#8E87A4]">
                    {t.recommendedSections.join(' · ')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onDeleteArticleType(t.id)}
                  aria-label={`حذف نوع مقاله ${t.name}`}
                  className="rounded-lg p-1.5 text-[#7A7390] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
          {filteredTypes.length === 0 && (
            <div className="mt-6 rounded-2xl border border-[#E5E0F0] bg-white px-6 py-10 text-center text-[13.5px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#181524] dark:text-[#9D95B4]">
              {articleTypes.length === 0 ? 'هنوز مدل مقاله‌ای ثبت نشده است.' : 'مدل مقاله‌ای مطابق جستجو یافت نشد.'}
            </div>
          )}
        </>
      )}

      {/* MASTER PROMPT & JOURNAL DETAILS PREVIEW MODAL */}
      {previewJournal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="مشخصات و مستر پرامپت مجله"
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-3xl border border-[#E5E0F0] bg-white p-6 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#F1EFF8]"
          >
            <div className="flex items-center justify-between border-b border-[#F2EEF9] pb-4 dark:border-[#252036]">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-100 text-[#6D28D9] dark:bg-violet-950/60 dark:text-violet-300">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-[18px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    {previewJournal.name}
                  </h2>
                  <p className="text-[12px] text-[#736B88] dark:text-[#9D95B4]">
                    ناشر: {previewJournal.publisher || 'بین‌المللی'} · حوزه: {previewJournal.discipline || 'عمومی'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPreviewJournal(null)}
                className="rounded-xl p-2 text-[#736B88] hover:bg-[#F2EEF9] dark:hover:bg-[#252036]"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-5 text-[13.5px] leading-7 text-[#3E3752] dark:text-[#D5D0E4]">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-2xl bg-[#FAF8FE] p-4 text-[12.5px] dark:bg-[#13111C]">
                <div>
                  <span className="block text-[#736B88]">سبک ارجاع‌دهی:</span>
                  <span className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">{previewJournal.citationStyle || 'APA'}</span>
                </div>
                <div>
                  <span className="block text-[#736B88]">سقف کل کلمات:</span>
                  <span className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">{formatPersianNumber(previewJournal.wordLimit || 6000)} واژه</span>
                </div>
                <div>
                  <span className="block text-[#736B88]">سقف چکیده:</span>
                  <span className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">{formatPersianNumber(previewJournal.abstractWordLimit || 250)} واژه</span>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">ساختار الزامی بخش‌ها (IMRAD / Sections)</h3>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {previewJournal.sections.map((sec, idx) => (
                    <span
                      key={idx}
                      className="rounded-lg bg-[#EAE2FB] px-3 py-1 font-mono text-[12px] font-semibold text-[#4C1D95] dark:bg-[#282042] dark:text-[#C4B5FD]"
                    >
                      {sec}
                    </span>
                  ))}
                </div>
              </div>

              {previewJournal.constraints && (
                <div>
                  <h3 className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">ضوابط داوری و نگارشی</h3>
                  <p className="mt-1 text-[13px] text-[#5E5773] dark:text-[#AAA3BF]">{previewJournal.constraints}</p>
                </div>
              )}

              <div>
                <h3 className="font-bold text-[#1A1626] dark:text-[#F4F2FA]">مستر پرامپت و قالب اجرایی</h3>
                <pre
                  dir="ltr"
                  className="mt-2 overflow-x-auto rounded-xl bg-[#1D1B28] p-4 font-mono text-[11.5px] leading-6 text-[#E2DEEF]"
                >
                  {previewJournal.template || '## Abstract\n## Introduction\n## Methodology\n## Results\n## Discussion\n## References'}
                </pre>
              </div>
            </div>

            <div className="mt-6 flex items-center justify-between pt-4 border-t border-[#F2EEF9] dark:border-[#252036]">
              <button
                type="button"
                onClick={() => setPreviewJournal(null)}
                className="rounded-xl px-4 py-2 text-[13px] font-semibold text-[#5C5570]"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = previewJournal.id;
                  setPreviewJournal(null);
                  onUseJournalInChat(id);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-5 py-2.5 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
              >
                <MessageSquarePlus className="h-4 w-4" />
                <span>شروع گفت‌وگو با این مجله</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
