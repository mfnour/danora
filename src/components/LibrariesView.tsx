import { useMemo, useState } from 'react';
import {
  BookOpen,
  FileText,
  Folder,
  FolderPlus,
  LayoutGrid,
  LayoutList,
  MessageSquarePlus,
  Pencil,
  Pin,
  PinOff,
  Plus,
  Search,
  Sparkles,
  Table2,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AcademicLevelProfile,
  ArticleFormatProfile,
  ChatSession,
  JournalProfile,
  Library,
  LibraryAccent,
  LibraryKind,
} from '../types';
import { createId, formatPersianNumber } from '../utils/articleLogic';
import {
  LIBRARY_ACCENTS,
  LIBRARY_KINDS,
  LIBRARY_TEMPLATES,
  computeLibraryStats,
  filterAndSortLibraries,
  getLibraryAccentMeta,
  getLibraryKindMeta,
  type LibrarySortBy,
  type LibraryTemplate,
} from '../utils/libraryPresets';

type LibraryViewMode = 'grid' | 'rows' | 'table';

interface LibrariesViewProps {
  libraries: Library[];
  chats: ChatSession[];
  journals: JournalProfile[];
  formats: ArticleFormatProfile[];
  levels: AcademicLevelProfile[];
  onAddLibrary: (lib: Library) => void;
  onUpdateLibrary?: (lib: Library) => void;
  onDeleteLibrary: (id: string) => void;
  onAddCategory: (libraryId: string, name: string) => void;
  onDeleteCategory: (libraryId: string, categoryId: string) => void;
  onStartChatInLibrary: (libraryId: string, categoryId?: string) => void;
  onOpenChat: (chatId: string) => void;
}

export function LibrariesView({
  libraries,
  chats,
  journals,
  formats,
  levels,
  onAddLibrary,
  onUpdateLibrary,
  onDeleteLibrary,
  onAddCategory,
  onDeleteCategory,
  onStartChatInLibrary,
  onOpenChat,
}: LibrariesViewProps) {
  const [viewMode, setViewMode] = useState<LibraryViewMode>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<'all' | LibraryKind>('all');
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [sortBy, setSortBy] = useState<LibrarySortBy>('recent');
  const [categoryInputs, setCategoryInputs] = useState<Record<string, string>>({});

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingLib, setEditingLib] = useState<Library | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Library | null>(null);

  // Form fields
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [kind, setKind] = useState<LibraryKind>('paper');
  const [colorAccent, setColorAccent] = useState<LibraryAccent>('violet');
  const [tagsInput, setTagsInput] = useState('');
  const [defaultJournalId, setDefaultJournalId] = useState('');
  const [defaultFormatId, setDefaultFormatId] = useState('');
  const [defaultLevelId, setDefaultLevelId] = useState('');
  const [starterCategories, setStarterCategories] = useState<string[]>([]);

  const stats = useMemo(() => computeLibraryStats(libraries, chats), [libraries, chats]);

  const filteredLibraries = useMemo(
    () =>
      filterAndSortLibraries(libraries, chats, {
        query: searchQuery,
        kindFilter,
        pinnedOnly,
        sortBy,
      }),
    [libraries, chats, searchQuery, kindFilter, pinnedOnly, sortBy],
  );

  const openCreateModal = (template?: LibraryTemplate) => {
    setEditingLib(null);
    if (template) {
      setName(template.name);
      setDescription(template.description);
      setKind(template.kind);
      setColorAccent(template.colorAccent);
      setTagsInput(template.tags.join('، '));
      setStarterCategories(template.categories);
    } else {
      setName('');
      setDescription('');
      setKind('paper');
      setColorAccent('violet');
      setTagsInput('');
      setStarterCategories([]);
    }
    setDefaultJournalId('');
    setDefaultFormatId('');
    setDefaultLevelId('');
    setTemplatesOpen(false);
    setModalOpen(true);
  };

  const openEditModal = (lib: Library) => {
    setEditingLib(lib);
    setName(lib.name);
    setDescription(lib.description);
    setKind(lib.kind || 'paper');
    setColorAccent(lib.colorAccent || 'violet');
    setTagsInput((lib.tags || []).join('، '));
    setDefaultJournalId(lib.defaultJournalId || '');
    setDefaultFormatId(lib.defaultFormatId || '');
    setDefaultLevelId(lib.defaultLevelId || '');
    setStarterCategories([]);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const parsedTags = tagsInput
      .split(/[،,؛]/)
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 6);
    const now = new Date().toISOString();

    if (editingLib && onUpdateLibrary) {
      onUpdateLibrary({
        ...editingLib,
        name: name.trim(),
        description: description.trim(),
        kind,
        colorAccent,
        tags: parsedTags,
        defaultJournalId: defaultJournalId || undefined,
        defaultFormatId: defaultFormatId || undefined,
        defaultLevelId: defaultLevelId || undefined,
        updatedAt: now,
      });
    } else {
      onAddLibrary({
        id: createId('lib'),
        name: name.trim(),
        description: description.trim(),
        kind,
        colorAccent,
        tags: parsedTags,
        defaultJournalId: defaultJournalId || undefined,
        defaultFormatId: defaultFormatId || undefined,
        defaultLevelId: defaultLevelId || undefined,
        categories: starterCategories.map((catName) => ({
          id: createId('cat'),
          name: catName,
        })),
        createdAt: now,
        updatedAt: now,
      });
    }
    setModalOpen(false);
    setEditingLib(null);
  };

  const handleTogglePin = (lib: Library) => {
    if (!onUpdateLibrary) return;
    onUpdateLibrary({
      ...lib,
      pinned: !lib.pinned,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleQuickAddCategory = (libId: string) => {
    const val = (categoryInputs[libId] || '').trim();
    if (!val) return;
    onAddCategory(libId, val);
    setCategoryInputs((prev) => ({ ...prev, [libId]: '' }));
  };

  const hasFilters = searchQuery.trim() !== '' || kindFilter !== 'all' || pinnedOnly;

  return (
    <div className="mx-auto max-w-[1280px] px-4 py-7 sm:px-6">
      {/* Editorial Hero Banner */}
      <section className="relative mb-6 overflow-hidden rounded-3xl bg-gradient-to-br from-[#1C0F3B] via-[#150A2F] to-[#0B051A] p-6 text-white shadow-xl sm:p-8">
        <div className="pointer-events-none absolute -left-20 -top-20 h-72 w-72 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -right-12 h-72 w-72 rounded-full bg-indigo-500/15 blur-3xl" />

        <div className="relative z-10 flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1 text-[12px] font-semibold text-violet-200 backdrop-blur-md">
              <BookOpen className="h-3.5 w-3.5 text-violet-300" />
              <span>میز سازمان‌دهی پروژه‌های پژوهشی</span>
            </div>
            <h1 className="text-[23px] font-bold tracking-tight sm:text-[28px]">
              کتابخانه‌ها و فضای کاری پژوهش
            </h1>
            <p className="max-w-[660px] text-[13.5px] leading-relaxed text-violet-100/80">
              پروژه‌های مقاله، رساله، مرور نظام‌مند و پروپوزال را با قالب‌های تخصصی، رنگ‌بندی مجزا، برچسب‌ها و تنظیمات پیش‌فرض مجله یکجا مدیریت کنید.
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setTemplatesOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4 py-3 text-[13px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Sparkles className="h-4 w-4 text-violet-200" />
              <span>قالب‌های آماده</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal()}
              className="inline-flex items-center gap-2 rounded-2xl bg-[#7C3AED] px-4 py-3 text-[13px] font-semibold text-white shadow-sm transition-colors hover:bg-[#6D28D9]"
            >
              <FolderPlus className="h-4 w-4" />
              <span>کتابخانه جدید</span>
            </button>
          </div>
        </div>

        {/* Live KPI Strip */}
        <div className="relative z-10 mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: 'کل کتابخانه‌ها', value: stats.totalLibraries },
            { label: 'دسته‌های کاری', value: stats.totalCategories },
            { label: 'گفت‌وگوهای متصل', value: stats.totalChats },
            { label: 'سنجاق‌شده‌ها', value: stats.pinnedCount },
          ].map((kpi) => (
            <div
              key={kpi.label}
              className="rounded-2xl border border-white/12 bg-white/8 px-4 py-3 backdrop-blur-md"
            >
              <div className="text-[11.5px] text-violet-200/80">{kpi.label}</div>
              <div className="mt-1 text-[20px] font-bold tabular-nums text-white">
                {formatPersianNumber(kpi.value)}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Toolbar: Search, Kind Filters, Pin Toggle, Sort, View Mode */}
      <div className="mb-6 space-y-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#847C99]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جست‌وجو در نام کتابخانه، توضیح، برچسب یا نام دسته..."
              aria-label="جست‌وجو در کتابخانه‌ها"
              className="w-full rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] py-2.5 pr-10 pl-8 text-[13px] text-[#1A1626] placeholder:text-[#8E87A3] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#ECEAF5]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="پاک کردن جست‌وجو"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-[#847C99] hover:text-[#1A1626] dark:hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={pinnedOnly}
              onClick={() => setPinnedOnly((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-[12.5px] font-semibold transition-colors ${
                pinnedOnly
                  ? 'border-[#6D28D9] bg-[#F3EFFE] text-[#4C1D95] dark:border-[#8B5CF6] dark:bg-[#2A2046] dark:text-[#DDD6FE]'
                  : 'border-[#DFD9ED] bg-white text-[#5B5273] hover:bg-[#FAF9FD] dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#B8B1CD]'
              }`}
            >
              <Pin className="h-3.5 w-3.5" />
              <span>فقط سنجاق‌شده</span>
            </button>

            <select
              aria-label="مرتب‌سازی کتابخانه‌ها"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LibrarySortBy)}
              className="rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] px-3 py-2 text-[12.5px] font-semibold text-[#3C3552] focus:border-[#6D28D9] focus:outline-none dark:border-[#2F2A42] dark:bg-[#13111C] dark:text-[#E2DEF0]"
            >
              <option value="recent">جدیدترین</option>
              <option value="chats">بیشترین گفت‌وگو</option>
              <option value="categories">بیشترین دسته</option>
              <option value="title">حروف الفبا</option>
            </select>

            {/* 3-mode view switcher */}
            <div
              role="group"
              aria-label="حالت نمایش کتابخانه‌ها"
              className="flex items-center gap-0.5 rounded-xl border border-[#DFD9ED] bg-[#FAF9FD] p-1 dark:border-[#2F2A42] dark:bg-[#13111C]"
            >
              {(
                [
                  { id: 'grid', label: 'کارتی', icon: LayoutGrid },
                  { id: 'rows', label: 'ردیفی', icon: LayoutList },
                  { id: 'table', label: 'جدولی', icon: Table2 },
                ] as const
              ).map((m) => {
                const Icon = m.icon;
                const active = viewMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={active}
                    aria-label={`نمایش ${m.label}`}
                    onClick={() => setViewMode(m.id)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                        : 'text-[#645C7A] hover:text-[#1A1626] dark:text-[#A49DB8] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">{m.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Kind Filter Chips */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-[#F0ECF8] pt-3 dark:border-[#242034]">
          <button
            type="button"
            onClick={() => setKindFilter('all')}
            className={`rounded-lg px-3 py-1 text-[12px] font-semibold transition-colors ${
              kindFilter === 'all'
                ? 'bg-[#6D28D9] text-white'
                : 'bg-[#F5F2FB] text-[#5B5273] hover:bg-[#ECE7F6] dark:bg-[#211D30] dark:text-[#C5BFD8]'
            }`}
          >
            همه انواع ({formatPersianNumber(libraries.length)})
          </button>
          {LIBRARY_KINDS.map((k) => {
            const count = libraries.filter((l) => (l.kind || 'paper') === k.id).length;
            const active = kindFilter === k.id;
            return (
              <button
                key={k.id}
                type="button"
                onClick={() => setKindFilter(k.id)}
                className={`rounded-lg px-3 py-1 text-[12px] font-semibold transition-colors tabular-nums ${
                  active
                    ? 'bg-[#6D28D9] text-white'
                    : 'bg-[#F5F2FB] text-[#5B5273] hover:bg-[#ECE7F6] dark:bg-[#211D30] dark:text-[#C5BFD8]'
                }`}
              >
                {k.shortLabel}
                {count > 0 && <span className="mr-1 opacity-75">({formatPersianNumber(count)})</span>}
              </button>
            );
          })}
          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setKindFilter('all');
                setPinnedOnly(false);
              }}
              className="mr-auto text-[12px] font-semibold text-rose-600 hover:underline dark:text-rose-400"
            >
              پاک کردن فیلترها
            </button>
          )}
        </div>
      </div>

      {/* Empty State */}
      {filteredLibraries.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-[#DAD3EC] bg-white px-6 py-14 text-center dark:border-[#322C47] dark:bg-[#171422]">
          <Folder className="mx-auto mb-3 h-10 w-10 text-[#A79BC6]" />
          <p className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            {libraries.length === 0
              ? 'هنوز کتابخانه‌ای ایجاد نشده است'
              : 'کتابخانه‌ای مطابق فیلتر فعلی یافت نشد'}
          </p>
          <p className="mt-1.5 text-[13px] text-[#6E6783] dark:text-[#A39CB7]">
            {libraries.length === 0
              ? 'می‌توانید با یکی از قالب‌های آماده پژوهشی در چند ثانیه شروع کنید.'
              : 'عبارت جست‌وجو یا فیلتر دسته‌بندی را تغییر دهید.'}
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
            {hasFilters ? (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setKindFilter('all');
                  setPinnedOnly(false);
                }}
                className="rounded-xl border border-[#DCD6EA] px-4 py-2 text-[13px] font-semibold text-[#4E4764] hover:bg-[#F3EFFE] dark:border-[#322C47] dark:text-[#CFC9E2]"
              >
                بازنشانی فیلترها
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setTemplatesOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
              >
                <Sparkles className="h-4 w-4" />
                <span>انتخاب از قالب‌های آماده</span>
              </button>
            )}
          </div>
        </div>
      ) : viewMode === 'grid' ? (
        /* GRID VIEW (Default) */
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredLibraries.map((lib) => {
            const libChats = chats.filter((c) => c.libraryId === lib.id);
            const journal = journals.find((j) => j.id === lib.defaultJournalId);
            const format = formats.find((f) => f.id === lib.defaultFormatId);
            const level = levels.find((l) => l.id === lib.defaultLevelId);
            const accent = getLibraryAccentMeta(lib.colorAccent);
            const kindMeta = getLibraryKindMeta(lib.kind);
            const catVal = categoryInputs[lib.id] || '';

            return (
              <article
                key={lib.id}
                className={`group flex flex-col overflow-hidden rounded-3xl border border-[#E5E0F0] bg-white shadow-xs transition-all hover:shadow-md dark:border-[#2C273F] dark:bg-[#171422] ${accent.ringClass}`}
              >
                {/* Top Color Accent Ribbon */}
                <div className={`h-1.5 w-full ${accent.stripeClass}`} />

                <div className="flex flex-1 flex-col p-5">
                  {/* Top meta & actions row */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${accent.iconBgClass} ${accent.iconTextClass}`}
                      >
                        <Folder className="h-4.5 w-4.5" />
                      </div>
                      <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${accent.badgeClass}`}>
                        {kindMeta.shortLabel}
                      </span>
                      {lib.pinned && (
                        <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[10.5px] font-semibold text-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          <Pin className="h-2.5 w-2.5" />
                          سنجاق‌شده
                        </span>
                      )}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                      {onUpdateLibrary && (
                        <button
                          type="button"
                          onClick={() => handleTogglePin(lib)}
                          aria-label={lib.pinned ? `برداشتن سنجاق «${lib.name}»` : `سنجاق کردن «${lib.name}»`}
                          title={lib.pinned ? 'برداشتن سنجاق' : 'سنجاق در بالا'}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                            lib.pinned
                              ? 'text-amber-600 hover:bg-amber-50 dark:text-amber-400 dark:hover:bg-amber-950/40'
                              : 'text-[#847C99] hover:bg-[#F2EEF9] hover:text-[#1A1626] dark:hover:bg-[#241E38]'
                          }`}
                        >
                          {lib.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
                        </button>
                      )}
                      {onUpdateLibrary && (
                        <button
                          type="button"
                          onClick={() => openEditModal(lib)}
                          aria-label={`ویرایش کتابخانه «${lib.name}»`}
                          title="ویرایش"
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7A7390] hover:bg-[#F2EEF9] hover:text-[#6D28D9] dark:hover:bg-[#241E38] dark:hover:text-[#C4B5FD]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPendingDelete(lib)}
                        aria-label={`حذف کتابخانه «${lib.name}»`}
                        title="حذف"
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#7A7390] hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Full-width title */}
                  <h2 className="mt-3 text-[16.5px] font-bold leading-snug text-[#1A1626] dark:text-[#F4F2FA]">
                    {lib.name}
                  </h2>

                  {lib.description && (
                    <p className="mt-3 line-clamp-2 text-[12.5px] leading-6 text-[#645C7A] dark:text-[#A49DB8]">
                      {lib.description}
                    </p>
                  )}

                  {/* Metadata & Tags */}
                  <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                    <span className="font-semibold text-[#1E192D] dark:text-[#E2DEF0]">
                      {formatPersianNumber(libChats.length)} گفت‌وگو
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatPersianNumber(lib.categories.length)} دسته</span>
                    {journal && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[140px]">{journal.name}</span>
                      </>
                    )}
                    {format && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{format.name}</span>
                      </>
                    )}
                    {level && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{level.name}</span>
                      </>
                    )}
                  </div>

                  {lib.tags && lib.tags.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {lib.tags.slice(0, 4).map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md border border-[#E5E0F0] bg-[#FAF9FD] px-2 py-0.5 text-[11px] font-medium text-[#5B5273] dark:border-[#2C273F] dark:bg-[#1D192B] dark:text-[#C5BFD8]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Categories */}
                  <div className="mt-4 flex-1 border-t border-[#F0ECF8] pt-3.5 dark:border-[#242034]">
                    <div className="mb-2 text-[11.5px] font-semibold text-[#5A5370] dark:text-[#B5AEC9]">
                      مراحل و دسته‌بندی‌ها
                    </div>
                    <div className="space-y-1.5">
                      {lib.categories.length === 0 ? (
                        <p className="py-1 text-[12px] text-[#8E87A3]">
                          دسته‌ای تعریف نشده است؛ از کادر پایین اضافه کنید.
                        </p>
                      ) : (
                        lib.categories.map((cat) => {
                          const catCount = libChats.filter((c) => c.categoryId === cat.id).length;
                          return (
                            <div
                              key={cat.id}
                              className="flex items-center justify-between gap-2 rounded-xl bg-[#FAF8FE] px-3 py-1.5 text-[12.5px] transition-colors hover:bg-[#F3EEFD] dark:bg-[#1D192B] dark:hover:bg-[#27203C]"
                            >
                              <button
                                type="button"
                                onClick={() => onStartChatInLibrary(lib.id, cat.id)}
                                className="flex min-w-0 flex-1 items-center justify-between text-right text-[#2C2640] hover:text-[#6D28D9] dark:text-[#E2DEF0] dark:hover:text-[#C4B5FD]"
                              >
                                <span className="truncate font-medium">{cat.name}</span>
                                <span className="mr-2 shrink-0 text-[11px] text-[#837B99] tabular-nums">
                                  {formatPersianNumber(catCount)} چت
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteCategory(lib.id, cat.id)}
                                aria-label={`حذف دسته «${cat.name}»`}
                                className="rounded p-1 text-[#8A82A0] hover:text-rose-600"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>

                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleQuickAddCategory(lib.id);
                      }}
                      className="mt-2.5 flex gap-1.5"
                    >
                      <input
                        value={catVal}
                        onChange={(e) =>
                          setCategoryInputs((prev) => ({ ...prev, [lib.id]: e.target.value }))
                        }
                        placeholder="دسته جدید..."
                        aria-label={`افزودن دسته به ${lib.name}`}
                        className="min-w-0 flex-1 rounded-xl border border-[#DFD9ED] bg-transparent px-2.5 py-1.5 text-[12px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47]"
                      />
                      <button
                        type="submit"
                        aria-label={`ثبت دسته جدید در ${lib.name}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#D4C7F8] bg-[#F5F0FE] px-2.5 py-1.5 text-[11.5px] font-semibold text-[#5B21B6] hover:bg-[#EAE1FC] dark:border-[#4C368A] dark:bg-[#281F44] dark:text-[#DDD6FE]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>افزودن</span>
                      </button>
                    </form>
                  </div>

                  {/* Recent Chats */}
                  {libChats.length > 0 && (
                    <div className="mt-3.5 border-t border-[#F0ECF8] pt-3 dark:border-[#242034]">
                      <div className="mb-1.5 text-[11px] font-semibold text-[#7D7592]">
                        گفت‌وگوهای اخیر
                      </div>
                      <div className="space-y-1">
                        {libChats.slice(0, 2).map((chat) => (
                          <button
                            key={chat.id}
                            type="button"
                            onClick={() => onOpenChat(chat.id)}
                            className="flex w-full items-center gap-1.5 truncate rounded-lg px-2 py-1 text-right text-[12px] text-[#453E5C] hover:bg-[#F3EFFC] hover:text-[#5B21B6] dark:text-[#C7C1DC] dark:hover:bg-[#241E38]"
                          >
                            <FileText className="h-3.5 w-3.5 shrink-0 opacity-70" />
                            <span className="truncate">{chat.title}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Primary Card Action */}
                  <button
                    type="button"
                    onClick={() => onStartChatInLibrary(lib.id)}
                    className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#6D28D9] px-4 py-2.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] dark:bg-[#7C3AED]"
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    <span>شروع گفت‌وگو در این کتابخانه</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : viewMode === 'rows' ? (
        /* ROWS VIEW */
        <div className="space-y-3">
          {filteredLibraries.map((lib) => {
            const libChats = chats.filter((c) => c.libraryId === lib.id);
            const accent = getLibraryAccentMeta(lib.colorAccent);
            const kindMeta = getLibraryKindMeta(lib.kind);
            const journal = journals.find((j) => j.id === lib.defaultJournalId);
            return (
              <article
                key={lib.id}
                className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white p-4 shadow-xs transition-all hover:shadow-md sm:flex-row sm:items-center sm:justify-between dark:border-[#2C273F] dark:bg-[#171422]"
              >
                <div className="flex min-w-0 items-start gap-3.5">
                  <div
                    className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${accent.iconBgClass} ${accent.iconTextClass}`}
                  >
                    <Folder className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="truncate text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                        {lib.name}
                      </h2>
                      <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${accent.badgeClass}`}>
                        {kindMeta.shortLabel}
                      </span>
                      {lib.pinned && (
                        <Pin className="h-3.5 w-3.5 text-amber-500" aria-label="سنجاق‌شده" />
                      )}
                    </div>
                    {lib.description && (
                      <p className="mt-1 line-clamp-1 text-[12.5px] text-[#645C7A] dark:text-[#A49DB8]">
                        {lib.description}
                      </p>
                    )}
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[11.5px] text-[#736B88] tabular-nums dark:text-[#9D95B4]">
                      <span>{formatPersianNumber(lib.categories.length)} دسته</span>
                      <span>·</span>
                      <span>{formatPersianNumber(libChats.length)} گفت‌وگو</span>
                      {journal && (
                        <>
                          <span>·</span>
                          <span>{journal.name}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1.5 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => onStartChatInLibrary(lib.id)}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 py-2 text-[12px] font-semibold text-white hover:bg-[#5B21B6]"
                  >
                    <MessageSquarePlus className="h-3.5 w-3.5" />
                    <span>گفت‌وگوی جدید</span>
                  </button>
                  {onUpdateLibrary && (
                    <button
                      type="button"
                      onClick={() => handleTogglePin(lib)}
                      aria-label={lib.pinned ? `برداشتن سنجاق «${lib.name}»` : `سنجاق کردن «${lib.name}»`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD9ED] text-[#645C7A] hover:bg-[#FAF9FD] dark:border-[#322C47] dark:text-[#C5BFD8]"
                    >
                      {lib.pinned ? <PinOff className="h-4 w-4 text-amber-500" /> : <Pin className="h-4 w-4" />}
                    </button>
                  )}
                  {onUpdateLibrary && (
                    <button
                      type="button"
                      onClick={() => openEditModal(lib)}
                      aria-label={`ویرایش کتابخانه «${lib.name}»`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD9ED] text-[#645C7A] hover:bg-[#FAF9FD] dark:border-[#322C47] dark:text-[#C5BFD8]"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setPendingDelete(lib)}
                    aria-label={`حذف کتابخانه «${lib.name}»`}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#DFD9ED] text-[#7A7390] hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:border-[#322C47]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* TABLE VIEW */
        <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white shadow-sm dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-right text-[13px]">
              <thead>
                <tr className="border-b border-[#EFEBF7] bg-[#FAF9FD] text-[12px] font-bold text-[#5B5273] dark:border-[#28233A] dark:bg-[#13111C] dark:text-[#B8B1CD]">
                  <th className="px-4 py-3.5">نام کتابخانه</th>
                  <th className="px-4 py-3.5">نوع</th>
                  <th className="px-4 py-3.5">دسته‌ها</th>
                  <th className="px-4 py-3.5">گفت‌وگوها</th>
                  <th className="px-4 py-3.5">مجله پیش‌فرض</th>
                  <th className="px-4 py-3.5 text-left">اقدامات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECF8] dark:divide-[#242034]">
                {filteredLibraries.map((lib) => {
                  const libChats = chats.filter((c) => c.libraryId === lib.id);
                  const accent = getLibraryAccentMeta(lib.colorAccent);
                  const kindMeta = getLibraryKindMeta(lib.kind);
                  const journal = journals.find((j) => j.id === lib.defaultJournalId);
                  return (
                    <tr
                      key={lib.id}
                      className="transition-colors hover:bg-[#FAF9FD] dark:hover:bg-[#1C1829]"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${accent.swatchClass}`} />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                              <span className="truncate">{lib.name}</span>
                              {lib.pinned && <Pin className="h-3 w-3 text-amber-500" />}
                            </div>
                            {lib.tags && lib.tags.length > 0 && (
                              <div className="text-[11px] text-[#7D7592]">
                                {lib.tags.slice(0, 3).join(' · ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${accent.badgeClass}`}>
                          {kindMeta.shortLabel}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-semibold">
                        {formatPersianNumber(lib.categories.length)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-semibold">
                        {formatPersianNumber(libChats.length)}
                      </td>
                      <td className="px-4 py-3.5 text-[#645C7A] dark:text-[#A49DB8]">
                        {journal?.name || 'آزاد'}
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onStartChatInLibrary(lib.id)}
                            aria-label={`شروع گفت‌وگو در «${lib.name}»`}
                            className="rounded-lg bg-[#F3EFFE] p-2 text-[#6D28D9] hover:bg-[#E7DDFC] dark:bg-[#2A2046] dark:text-[#DDD6FE]"
                          >
                            <MessageSquarePlus className="h-3.5 w-3.5" />
                          </button>
                          {onUpdateLibrary && (
                            <button
                              type="button"
                              onClick={() => openEditModal(lib)}
                              aria-label={`ویرایش کتابخانه «${lib.name}»`}
                              className="rounded-lg p-2 text-[#645C7A] hover:bg-[#F2EEF9] dark:hover:bg-[#241E38]"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setPendingDelete(lib)}
                            aria-label={`حذف کتابخانه «${lib.name}»`}
                            className="rounded-lg p-2 text-[#7A7390] hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Templates Gallery Modal */}
      {templatesOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setTemplatesOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="قالب‌های آماده کتابخانه پژوهشی"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-[#E5E0F0] bg-white shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBF7] bg-[#FAF9FD] px-6 py-4 dark:border-[#28233A] dark:bg-[#13111C]">
              <div>
                <h2 className="text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  قالب‌های حرفه‌ای کتابخانه پژوهشی
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6682] dark:text-[#A49DB8]">
                  با یک کلیک یک فضای کاری کامل همراه با مراحل استاندارد و برچسب‌های آماده بسازید.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTemplatesOpen(false)}
                aria-label="بستن گالری قالب‌ها"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B6480] hover:bg-[#ECE7F6] dark:hover:bg-[#252036]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {LIBRARY_TEMPLATES.map((tpl) => {
                  const accent = getLibraryAccentMeta(tpl.colorAccent);
                  const kindMeta = getLibraryKindMeta(tpl.kind);
                  return (
                    <div
                      key={tpl.id}
                      className="flex flex-col overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#13111C]"
                    >
                      <div className={`h-1.5 w-full ${accent.stripeClass}`} />
                      <div className="flex flex-1 flex-col p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                            {tpl.name}
                          </span>
                          <span className={`rounded-md px-2 py-0.5 text-[10.5px] font-bold ${accent.badgeClass}`}>
                            {kindMeta.shortLabel}
                          </span>
                        </div>
                        <p className="mt-1.5 text-[12.5px] leading-6 text-[#645C7A] dark:text-[#A49DB8]">
                          {tpl.description}
                        </p>
                        <div className="mt-3 mb-4 flex flex-wrap gap-1.5">
                          {tpl.categories.map((c) => (
                            <span
                              key={c}
                              className="rounded-md bg-[#F5F2FB] px-2 py-0.5 text-[11px] text-[#4E4764] dark:bg-[#221E32] dark:text-[#CFC9E2]"
                            >
                              {c}
                            </span>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => openCreateModal(tpl)}
                          className="mt-auto rounded-xl bg-[#6D28D9] px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6]"
                        >
                          استفاده از این قالب
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create / Edit Library Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-5"
          onClick={() => setModalOpen(false)}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={editingLib ? 'ویرایش کتابخانه' : 'ایجاد کتابخانه جدید'}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSave}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-[#E5E0F0] bg-white shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBF7] bg-[#FAF9FD] px-6 py-4 dark:border-[#28233A] dark:bg-[#13111C]">
              <h2 className="text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                {editingLib ? 'ویرایش کتابخانه' : 'ایجاد کتابخانه پژوهشی جدید'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="بستن فرم کتابخانه"
                className="flex h-9 w-9 items-center justify-center rounded-xl text-[#6B6480] hover:bg-[#ECE7F6] dark:hover:bg-[#252036]"
              >
                <X className="h-4.5 w-4.5" />
              </button>
            </div>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="lib-name" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    نام کتابخانه *
                  </label>
                  <input
                    id="lib-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="مثلاً: مقاله هوش مصنوعی در تصویربرداری پزشکی"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3.5 py-2.5 text-[13.5px] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="lib-desc" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    توضیح کوتاه
                  </label>
                  <textarea
                    id="lib-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="هدف، موضوع یا استاندارد نگارش این فضای کاری..."
                    className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3.5 py-2 text-[13px] focus:border-[#6D28D9] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>

                <div>
                  <label htmlFor="lib-kind" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    نوع پژوهش
                  </label>
                  <select
                    id="lib-kind"
                    value={kind}
                    onChange={(e) => {
                      const nextKind = e.target.value as LibraryKind;
                      setKind(nextKind);
                    }}
                    className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3 py-2.5 text-[13px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  >
                    {LIBRARY_KINDS.map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="lib-tags" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    برچسب‌ها (با ویرگول جدا کنید)
                  </label>
                  <input
                    id="lib-tags"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="ISI، Q1، ۱۴۰۴"
                    className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3.5 py-2.5 text-[13px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  />
                </div>

                <div className="sm:col-span-2">
                  <span className="mb-2 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    تم رنگی کتابخانه
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {LIBRARY_ACCENTS.map((a) => {
                      const active = colorAccent === a.id;
                      return (
                        <button
                          key={a.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setColorAccent(a.id)}
                          className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-[12px] font-semibold transition-all ${
                            active
                              ? 'border-[#6D28D9] bg-[#F3EFFE] text-[#4C1D95] dark:border-[#8B5CF6] dark:bg-[#2A2046] dark:text-[#DDD6FE]'
                              : 'border-[#E5E0F0] bg-white text-[#5B5273] dark:border-[#2C273F] dark:bg-[#13111C] dark:text-[#B8B1CD]'
                          }`}
                        >
                          <span className={`h-3.5 w-3.5 rounded-full ${a.swatchClass}`} />
                          <span>{a.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label htmlFor="lib-journal" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                    مجله پیش‌فرض
                  </label>
                  <select
                    id="lib-journal"
                    value={defaultJournalId}
                    onChange={(e) => setDefaultJournalId(e.target.value)}
                    className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-3 py-2.5 text-[13px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                  >
                    <option value="">بدون پیش‌فرض</option>
                    {journals.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="lib-format" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                      فرمت
                    </label>
                    <select
                      id="lib-format"
                      value={defaultFormatId}
                      onChange={(e) => setDefaultFormatId(e.target.value)}
                      className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-2.5 py-2.5 text-[12.5px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                    >
                      <option value="">آزاد</option>
                      {formats.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="lib-level" className="mb-1.5 block text-[12.5px] font-bold text-[#3C3552] dark:text-[#DFDBF0]">
                      مقطع/سطح
                    </label>
                    <select
                      id="lib-level"
                      value={defaultLevelId}
                      onChange={(e) => setDefaultLevelId(e.target.value)}
                      className="w-full rounded-xl border border-[#DBD5E9] bg-[#FAF9FD] px-2.5 py-2.5 text-[12.5px] focus:border-[#6D28D9] focus:outline-none dark:border-[#322C47] dark:bg-[#13111C]"
                    >
                      <option value="">آزاد</option>
                      {levels.map((l) => (
                        <option key={l.id} value={l.id}>
                          {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {!editingLib && starterCategories.length > 0 && (
                <div className="rounded-2xl border border-[#E5E0F0] bg-[#FAF9FD] p-3.5 dark:border-[#2C273F] dark:bg-[#13111C]">
                  <div className="mb-2 text-[12px] font-bold text-[#4E4764] dark:text-[#C8C2DC]">
                    دسته‌های اولیه از قالب انتخاب‌شده ({formatPersianNumber(starterCategories.length)} مرحله)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {starterCategories.map((c) => (
                      <span
                        key={c}
                        className="rounded-md bg-[#F3EFFE] px-2 py-0.5 text-[11.5px] font-medium text-[#4C1D95] dark:bg-[#2A2046] dark:text-[#DDD6FE]"
                      >
                        {c}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 border-t border-[#EFEBF7] bg-[#FAF9FD] px-6 py-4 dark:border-[#28233A] dark:bg-[#13111C]">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-xl border border-[#DCD6EA] bg-white px-4 py-2 text-[13px] font-semibold text-[#4E4764] hover:bg-[#F2EEF9] dark:border-[#322C47] dark:bg-[#191625] dark:text-[#CFC9E2]"
              >
                انصراف
              </button>
              <button
                type="submit"
                className="rounded-xl bg-[#6D28D9] px-5 py-2 text-[13px] font-semibold text-white hover:bg-[#5B21B6]"
              >
                {editingLib ? 'ذخیره تغییرات' : 'ایجاد کتابخانه'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {pendingDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
          onClick={() => setPendingDelete(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تایید حذف کتابخانه"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-[#E5E0F0] bg-white p-6 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <h2 className="text-[16px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              حذف کتابخانه «{pendingDelete.name}»
            </h2>
            <p className="mt-2 text-[13px] leading-6 text-[#645C7A] dark:text-[#A49DB8]">
              دسته‌بندی‌های داخل این کتابخانه حذف می‌شوند، اما گفت‌وگوهای متصل همچنان در فهرست چت‌های شما باقی خواهند ماند.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                className="rounded-xl border border-[#DCD6EA] px-4 py-2 text-[12.5px] font-semibold text-[#4E4764] hover:bg-[#F2EEF9] dark:border-[#322C47] dark:text-[#CFC9E2]"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteLibrary(pendingDelete.id);
                  setPendingDelete(null);
                }}
                className="rounded-xl bg-rose-600 px-4 py-2 text-[12.5px] font-semibold text-white hover:bg-rose-700"
              >
                تایید حذف
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
