import { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  FileCode2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Check,
  CheckCircle2,
  Edit3,
  Eye,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import type { SkillFile } from '../types';
import {
  buildUnifiedSkillsMarkdown,
  createId,
  formatPersianNumber,
  sanitizeFilename,
} from '../utils/articleLogic';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface SkillsViewProps {
  skills: SkillFile[];
  onSaveSkill: (skill: SkillFile) => void;
  onToggleSkill: (skillId: string) => void;
  onDeleteSkill: (skillId: string) => void;
}

export function SkillsView({
  skills,
  onSaveSkill,
  onToggleSkill,
  onDeleteSkill,
}: SkillsViewProps) {
  const [selectedId, setSelectedId] = useState<string | null>(skills[0]?.id ?? null);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'enabled' | 'disabled'>('all');
  const [editMode, setEditMode] = useState(false);
  const [draftContent, setDraftContent] = useState('');
  const [draftName, setDraftName] = useState('');
  const [draftSummary, setDraftSummary] = useState('');
  const [copied, setCopied] = useState(false);

  // New skill modal
  const [showNewModal, setShowNewModal] = useState(false);
  const [newName, setNewName] = useState('');
  const [newFilename, setNewFilename] = useState('');
  const [newSummary, setNewSummary] = useState('');
  const [newContent, setNewContent] = useState(
`# نام مهارت جدید\n\n## وظیفه و دستورالعمل\nدستورالعمل‌های دقیق مستر را اینجا وارد کنید...\n\n## قالب خروجی\nخروجی مورد انتظار...`
  );

  const fileRef = useRef<HTMLInputElement | null>(null);

  const selected = useMemo(() => {
    return skills.find((s) => s.id === selectedId) || skills[0] || null;
  }, [skills, selectedId]);

  // When selected changes, update draft
  useMemo(() => {
    if (selected) {
      setDraftContent(selected.content);
      setDraftName(selected.name);
      setDraftSummary(selected.summary);
      setEditMode(false);
    }
  }, [selected?.id]);

  const enabledCount = skills.filter((s) => s.enabled).length;

  const filteredSkills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return skills.filter((s) => {
      if (filterMode === 'enabled' && !s.enabled) return false;
      if (filterMode === 'disabled' && s.enabled) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.filename.toLowerCase().includes(q) ||
        s.summary.toLowerCase().includes(q) ||
        s.content.toLowerCase().includes(q)
      );
    });
  }, [skills, search, filterMode]);

  const downloadMarkdown = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename.endsWith('.md') ? filename : `${filename}.md`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleUploadMd = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    for (const file of Array.from(files)) {
      const text = await file.text();
      const baseName = file.name.replace(/\.(md|markdown|txt)$/i, '');
      const item: SkillFile = {
        id: createId('skill'),
        name: baseName,
        filename: sanitizeFilename(file.name, 'skill.md'),
        summary: 'بارگذاری‌شده از فایل محلی',
        content: text,
        enabled: true,
        updatedAt: new Date().toISOString(),
      };
      onSaveSkill(item);
      setSelectedId(item.id);
    }
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleCreateNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    const fname = newFilename.trim()
      ? sanitizeFilename(newFilename.trim(), 'custom-skill.md')
      : `${sanitizeFilename(newName.trim(), 'skill')}.md`;
    const item: SkillFile = {
      id: createId('skill'),
      name: newName.trim(),
      filename: fname.endsWith('.md') ? fname : `${fname}.md`,
      summary: newSummary.trim() || 'دستورالعمل تخصصی پژوهشی',
      content: newContent,
      enabled: true,
      updatedAt: new Date().toISOString(),
    };
    onSaveSkill(item);
    setSelectedId(item.id);
    setNewName('');
    setNewFilename('');
    setNewSummary('');
    setShowNewModal(false);
  };

  const handleSaveDraft = () => {
    if (!selected) return;
    const updated: SkillFile = {
      ...selected,
      name: draftName.trim() || selected.name,
      summary: draftSummary.trim() || selected.summary,
      content: draftContent,
      updatedAt: new Date().toISOString(),
    };
    onSaveSkill(updated);
    setEditMode(false);
  };

  const copyContent = (text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="mx-auto max-w-[1320px] px-4 py-8 sm:px-6">
      {/* Header Banner */}
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#2D1B54] via-[#1E113C] to-[#120A24] p-6 text-white shadow-xl sm:p-8">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-purple-500/20 blur-3xl pointer-events-none" />
        <div className="absolute -right-16 -bottom-16 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold text-purple-200 backdrop-blur-md">
              <Sparkles className="h-3.5 w-3.5 text-purple-300" />
              <span>موتور دستورالعمل‌ها و مهارت‌های هوش مصنوعی (.md)</span>
            </div>
            <h1 className="text-[24px] font-bold tracking-tight sm:text-[28px]">
              مدیریت و پیکربندی مهارت‌های آکادمیک (Master Skills)
            </h1>
            <p className="max-w-[720px] text-[13.5px] leading-relaxed text-purple-100/80">
              مهارت‌ها دستورالعمل‌های تخصصی مستر هستند که در زمان ارسال پیام به مدل هوش مصنوعی تزریق می‌شوند. فعال کردن هر مهارت، دقت نگارش، داوری و تحلیل را در سطح مقالات Q1 ارتقا می‌دهد. ({formatPersianNumber(enabledCount)} از {formatPersianNumber(skills.length)} فعال)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <input
              ref={fileRef}
              type="file"
              accept=".md,.markdown,.txt"
              multiple
              onChange={(e) => void handleUploadMd(e.target.files)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20"
            >
              <Upload className="h-4 w-4" />
              <span>آپلود فایل .md</span>
            </button>
            <button
              type="button"
              disabled={skills.length === 0}
              onClick={() =>
                downloadMarkdown('master-skills-pack.md', buildUnifiedSkillsMarkdown(skills))
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-[12.5px] font-semibold text-white backdrop-blur-md transition-colors hover:bg-white/20 disabled:opacity-50"
            >
              <Download className="h-4 w-4" />
              <span>دانلود پکیج یکپارچه</span>
            </button>
            <button
              type="button"
              onClick={() => setShowNewModal(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-[13px] font-bold text-[#4C1D95] shadow-lg transition-all hover:bg-purple-50"
            >
              <Plus className="h-4 w-4" />
              <span>تعریف مهارت جدید</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filter and Search Bar */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="relative min-w-[280px] flex-1 max-w-[420px]">
          <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7B7491]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="جستجوی عنوان، نام فایل یا محتوای مهارت..."
            aria-label="جستجوی مهارت‌ها"
            className="w-full rounded-2xl border border-[#DFD9ED] bg-white px-4 py-2.5 pr-9 text-[13px] text-[#1D192B] shadow-xs focus:border-[#7C3AED] focus:outline-none dark:border-[#2F2A42] dark:bg-[#181524] dark:text-[#F1EFF8]"
          />
        </div>

        <div
          role="tablist"
          aria-label="فیلتر وضعیت مهارت‌ها"
          className="inline-flex items-center gap-1 rounded-2xl border border-[#E5E0F0] bg-white p-1 shadow-xs dark:border-[#2C273F] dark:bg-[#171422]"
        >
          {(
            [
              { id: 'all', label: 'همه مهارت‌ها', count: skills.length },
              { id: 'enabled', label: 'فقط فعال', count: skills.filter((s) => s.enabled).length },
              { id: 'disabled', label: 'غیرفعال', count: skills.filter((s) => !s.enabled).length },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filterMode === tab.id}
              onClick={() => setFilterMode(tab.id)}
              className={`rounded-xl px-3.5 py-1.5 text-[12px] font-semibold transition-colors whitespace-nowrap ${
                filterMode === tab.id
                  ? 'bg-[#6D28D9] text-white shadow-xs dark:bg-[#7C3AED]'
                  : 'text-[#5A5270] hover:bg-[#F4F0FB] hover:text-[#1A1626] dark:text-[#ABA4BE] dark:hover:bg-[#221E33] dark:hover:text-[#F4F2FA]'
              }`}
            >
              <span>{tab.label}</span>
              <span className="mr-1.5 text-[11px] opacity-75 tabular-nums">
                ({formatPersianNumber(tab.count)})
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Split View: Left List, Right Editor/Preview */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[380px_1fr]">
        {/* Left Column: Skill Cards List */}
        <div className="space-y-3 overflow-y-auto max-h-[72vh] pr-1">
          {filteredSkills.map((skill) => {
            const isSelected = selected?.id === skill.id;
            return (
              <div
                key={skill.id}
                onClick={() => setSelectedId(skill.id)}
                className={`group relative flex cursor-pointer flex-col justify-between rounded-2xl border p-4 transition-all duration-200 ${
                  isSelected
                    ? 'border-[#7C3AED] bg-white shadow-md ring-2 ring-[#7C3AED]/20 dark:border-[#8B5CF6] dark:bg-[#1C182A]'
                    : skill.enabled
                      ? 'border-[#DCD2F6] bg-[#FAF8FE] hover:border-[#7C3AED]/50 dark:border-[#352C54] dark:bg-[#181524]'
                      : 'border-[#E5E0F0] bg-white hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#171422]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl font-mono text-[11.5px] font-bold ${
                        skill.enabled
                          ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                          : 'bg-[#EFEBF7] text-[#6D28D9] dark:bg-[#28213D] dark:text-[#C4B5FD]'
                      }`}
                    >
                      .md
                    </div>
                    <div className="min-w-0">
                      <h3 className="truncate text-[14px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                        {skill.name}
                      </h3>
                      <span
                        dir="ltr"
                        className="block truncate font-mono text-[11px] text-[#78708D] dark:text-[#9D95B4]"
                      >
                        {skill.filename}
                      </span>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={skill.enabled}
                      onClick={() => onToggleSkill(skill.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        skill.enabled ? 'bg-[#6D28D9] dark:bg-[#7C3AED]' : 'bg-[#D1C9E2] dark:bg-[#3E355B]'
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm ring-0 transition duration-200 ease-in-out ${
                          skill.enabled ? 'translate-x-0' : '-translate-x-5'
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <p className="mt-2.5 text-[12px] leading-relaxed text-[#605877] dark:text-[#A49DB8] line-clamp-2">
                  {skill.summary}
                </p>

                <div className="mt-3 flex items-center justify-between border-t border-[#F2EEF9] pt-2 text-[11px] text-[#867E9D] dark:border-[#252036] dark:text-[#8E87A5]">
                  <span className="tabular-nums">
                    حجم: {formatPersianNumber(skill.content.length)} کاراکتر
                  </span>
                  <span className={`font-semibold ${skill.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-[#78708D]'}`}>
                    {skill.enabled ? '● فعال در چت' : '○ غیرفعال'}
                  </span>
                </div>
              </div>
            );
          })}
          {filteredSkills.length === 0 && (
            <div className="rounded-2xl border border-[#E5E0F0] bg-white p-8 text-center text-[13px] text-[#736B88] dark:border-[#2C273F] dark:bg-[#171422] dark:text-[#9D95B4]">
              مهارتی با این مشخصات یافت نشد.
            </div>
          )}
        </div>

        {/* Right Column: Selected Skill Detail / Editor / Preview Pane */}
        <div className="flex flex-col rounded-3xl border border-[#E5E0F0] bg-white shadow-sm dark:border-[#2C273F] dark:bg-[#171422] overflow-hidden">
          {selected ? (
            <>
              {/* Detail Header Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ECE7F4] bg-[#FAF8FE] px-6 py-4 dark:border-[#252036] dark:bg-[#151220]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12.5px] font-bold text-[#6D28D9] dark:text-[#C4B5FD]">
                      {selected.filename}
                    </span>
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${selected.enabled ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300' : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'}`}>
                      {selected.enabled ? 'فعال' : 'غیرفعال'}
                    </span>
                  </div>
                  <h2 className="mt-1 text-[18px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                    {selected.name}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyContent(selected.content)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#5A5270] hover:bg-[#F3EFFD] dark:border-[#322C47] dark:bg-[#1C1927] dark:text-[#CFC9E2]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? 'کپی شد' : 'کپی متن'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadMarkdown(selected.filename, selected.content)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD7EB] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#5A5270] hover:bg-[#F3EFFD] dark:border-[#322C47] dark:bg-[#1C1927] dark:text-[#CFC9E2]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>دانلود .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditMode((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-[12px] font-semibold transition-colors ${
                      editMode
                        ? 'bg-[#6D28D9] text-white dark:bg-[#7C3AED]'
                        : 'border border-[#DDD7EB] bg-white text-[#5A5270] hover:bg-[#F3EFFD] dark:border-[#322C47] dark:bg-[#1C1927] dark:text-[#CFC9E2]'
                    }`}
                  >
                    {editMode ? <Eye className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                    <span>{editMode ? 'مشاهده پیش‌نمایش' : 'ویرایش دستورالعمل'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onDeleteSkill(selected.id)}
                    aria-label={`حذف مهارت ${selected.name}`}
                    className="rounded-xl border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50 dark:border-rose-900/50 dark:bg-[#1C1927] dark:text-rose-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Editor / Preview Content Area */}
              <div className="min-h-0 flex-1 overflow-y-auto p-6">
                {editMode ? (
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                          عنوان مهارت
                        </label>
                        <input
                          value={draftName}
                          onChange={(e) => setDraftName(e.target.value)}
                          className="w-full rounded-xl border border-[#DDD7EB] bg-transparent px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47]"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                          خلاصه کوتاه عملکرد
                        </label>
                        <input
                          value={draftSummary}
                          onChange={(e) => setDraftSummary(e.target.value)}
                          className="w-full rounded-xl border border-[#DDD7EB] bg-transparent px-3.5 py-2 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                        محتوای دستورالعمل مستر (Markdown)
                      </label>
                      <textarea
                        rows={16}
                        value={draftContent}
                        onChange={(e) => setDraftContent(e.target.value)}
                        className="w-full rounded-2xl border border-[#DDD7EB] bg-[#FAF8FE] p-4 font-mono text-[12.5px] leading-7 text-[#1A1626] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#14111E] dark:text-[#F2EFFA]"
                      />
                    </div>

                    <div className="flex justify-end gap-2.5 pt-2">
                      <button
                        type="button"
                        onClick={() => {
                          setDraftContent(selected.content);
                          setDraftName(selected.name);
                          setDraftSummary(selected.summary);
                          setEditMode(false);
                        }}
                        className="rounded-xl px-4 py-2 text-[13px] font-semibold text-[#5C5570] hover:bg-[#F3EFFB]"
                      >
                        انصراف
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveDraft}
                        className="rounded-xl bg-[#6D28D9] px-5 py-2 text-[13px] font-bold text-white shadow-md hover:bg-[#5B21B6]"
                      >
                        ذخیره تغییرات مستر
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="article-prose">
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {selected.content}
                    </ReactMarkdown>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-full items-center justify-center p-12 text-center text-[13.5px] text-[#736B88]">
              لطفاً یک مهارت را از لیست سمت راست انتخاب کنید.
            </div>
          )}
        </div>
      </div>

      {/* New Skill Creation Modal */}
      {showNewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 backdrop-blur-sm"
          onClick={() => setShowNewModal(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="تعریف مهارت جدید"
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-[680px] flex-col overflow-hidden rounded-3xl border border-[#E4DFEF] bg-white shadow-2xl dark:border-[#302A45] dark:bg-[#1C1829]"
          >
            <div className="flex items-center justify-between border-b border-[#EFEBF7] px-6 py-4 dark:border-[#2B253E]">
              <h3 className="text-[17px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                تعریف دستورالعمل و مهارت جدید (.md)
              </h3>
              <button
                type="button"
                onClick={() => setShowNewModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-xl text-[#6B6480] hover:bg-[#F2EEF9]"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateNew} className="min-h-0 flex-1 overflow-y-auto p-6 space-y-4">
              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                  عنوان نمایشی مهارت *
                </label>
                <input
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="مثلاً: داور بین‌المللی Q1"
                  className="w-full rounded-xl border border-[#DDD7EB] bg-transparent px-3.5 py-2.5 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                  نام فایل (.md)
                </label>
                <input
                  value={newFilename}
                  onChange={(e) => setNewFilename(e.target.value)}
                  placeholder="q1-reviewer.md"
                  className="w-full rounded-xl border border-[#DDD7EB] bg-transparent px-3.5 py-2.5 font-mono text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                  خلاصه عملکرد
                </label>
                <input
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="ارزیابی عمیق استدلال‌ها و روش‌شناسی"
                  className="w-full rounded-xl border border-[#DDD7EB] bg-transparent px-3.5 py-2.5 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47]"
                />
              </div>

              <div>
                <label className="mb-1 block text-[12px] font-medium text-[#554E6A] dark:text-[#B9B2CE]">
                  محتوای مستر (Markdown)
                </label>
                <textarea
                  rows={8}
                  value={newContent}
                  onChange={(e) => setNewContent(e.target.value)}
                  className="w-full rounded-xl border border-[#DDD7EB] bg-[#FAF8FE] p-3.5 font-mono text-[12.5px] leading-7 focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#322C47] dark:bg-[#14111E]"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-[#EFEBF7] dark:border-[#2B253E]">
                <button
                  type="button"
                  onClick={() => setShowNewModal(false)}
                  className="rounded-xl px-4 py-2 text-[13px] text-[#5C5570]"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#6D28D9] px-5 py-2 text-[13px] font-bold text-white shadow-md hover:bg-[#5B21B6]"
                >
                  ثبت و فعال‌سازی مهارت
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
