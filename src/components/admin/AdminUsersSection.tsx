import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AccountType, AdminOverview, AdminUserRow, AuthUser } from '../../types';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';

interface AdminUsersSectionProps {
  overview: AdminOverview;
  currentUser: AuthUser;
  onOverviewUpdated: (next: AdminOverview) => void;
  onOpenDossier: (userId: string) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

type SegmentFilter = 'all' | 'student' | 'researcher' | 'admin' | 'disabled';

export function AdminUsersSection({
  overview,
  currentUser,
  onOverviewUpdated,
  onOpenDossier,
  onNotify,
}: AdminUsersSectionProps) {
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState<SegmentFilter>('all');
  const [busyId, setBusyId] = useState<string | null>(null);

  // Create user modal
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newIdentifier, setNewIdentifier] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [newRole, setNewRole] = useState<'user' | 'admin'>('user');
  const [newAccountType, setNewAccountType] = useState<AccountType>('student');
  const [newUniversity, setNewUniversity] = useState('');
  const [newMajor, setNewMajor] = useState('');
  const [creating, setCreating] = useState(false);

  // Edit user drawer/modal
  const [editingUser, setEditingUser] = useState<AdminUserRow | null>(null);
  const [editName, setEditName] = useState('');
  const [editRole, setEditRole] = useState<'user' | 'admin'>('user');
  const [editAccountType, setEditAccountType] = useState<AccountType>('student');
  const [editDisabled, setEditDisabled] = useState(false);
  const [editUniversity, setEditUniversity] = useState('');
  const [editLevel, setEditLevel] = useState('');
  const [editMajor, setEditMajor] = useState('');
  const [editSpec, setEditSpec] = useState('');
  const [editStatus, setEditStatus] = useState('');
  const [editTokenLimit, setEditTokenLimit] = useState('');
  const [editRequestLimit, setEditRequestLimit] = useState('');
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return overview.users.filter((u) => {
      if (segment === 'student' && u.accountType !== 'student') return false;
      if (segment === 'researcher' && u.accountType !== 'researcher') return false;
      if (segment === 'admin' && u.role !== 'admin') return false;
      if (segment === 'disabled' && !u.disabled) return false;
      if (!q) return true;
      return (
        u.name.toLowerCase().includes(q) ||
        (u.username || '').toLowerCase().includes(q) ||
        (u.email || '').toLowerCase().includes(q) ||
        (u.profile?.university || '').toLowerCase().includes(q) ||
        (u.profile?.major || '').toLowerCase().includes(q)
      );
    });
  }, [overview.users, search, segment]);

  const openEditModal = (u: AdminUserRow) => {
    setEditingUser(u);
    setEditName(u.name);
    setEditRole(u.role);
    setEditAccountType(u.accountType === 'researcher' ? 'researcher' : 'student');
    setEditDisabled(u.disabled);
    setEditUniversity(u.profile?.university || '');
    setEditLevel(u.profile?.academicLevel || '');
    setEditMajor(u.profile?.major || '');
    setEditSpec(u.profile?.specialization || '');
    setEditStatus(u.profile?.educationStatus || '');
    setEditTokenLimit(u.customTokenLimit ? String(u.customTokenLimit) : '');
    setEditRequestLimit(u.customRequestLimit ? String(u.customRequestLimit) : '');
    setConfirmDeleteUserId(null);
  };

  const handleQuickPatch = async (
    userId: string,
    payload: Record<string, unknown>,
    successMsg: string,
  ) => {
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در به‌روزرسانی کاربر.');
      onOverviewUpdated(data as AdminOverview);
      onNotify(successMsg);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در به‌روزرسانی کاربر.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleResetUsage = async (userId: string) => {
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/reset-usage`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در بازنشانی مصرف.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      onNotify('مصرف امروز کاربر با موفقیت بازنشانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در بازنشانی مصرف.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleRevokeSessions = async (userId: string) => {
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}/revoke-sessions`, {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در لغو نشست‌ها.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      onNotify('تمام نشست‌های فعال کاربر با موفقیت باطل شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در لغو نشست‌ها.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    setBusyId(userId);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: 'DELETE',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در حذف کاربر.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setEditingUser(null);
      setConfirmDeleteUserId(null);
      onNotify('حساب کاربری با موفقیت حذف شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در حذف کاربر.', true);
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateUser = async (e: FormEvent) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          name: newName.trim(),
          identifier: newIdentifier.trim(),
          password: newPassword,
          role: newRole,
          accountType: newAccountType,
          profile: {
            university: newUniversity.trim() || 'ثبت توسط مدیر',
            major: newMajor.trim() || 'عمومی',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'ایجاد کاربر ناموفق بود.');
      if (data.overview) onOverviewUpdated(data.overview as AdminOverview);
      setCreateOpen(false);
      setNewName('');
      setNewIdentifier('');
      setNewPassword('');
      setNewUniversity('');
      setNewMajor('');
      onNotify('حساب کاربری جدید با موفقیت ایجاد شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ایجاد کاربر ناموفق بود.', true);
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingUser || savingEdit) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/users/${encodeURIComponent(editingUser.id)}`, {
        method: 'PUT',
        headers: authHeaders({ 'Content-Type': 'application/json' }),
        credentials: 'same-origin',
        body: JSON.stringify({
          name: editName.trim(),
          role: editRole,
          accountType: editAccountType,
          disabled: editDisabled,
          profile: {
            university: editUniversity.trim(),
            academicLevel: editLevel.trim(),
            major: editMajor.trim(),
            specialization: editSpec.trim(),
            educationStatus: editStatus.trim(),
          },
          customTokenLimit: editTokenLimit.trim() ? Number(editTokenLimit) : null,
          customRequestLimit: editRequestLimit.trim() ? Number(editRequestLimit) : null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'خطا در ذخیره تغییرات کاربر.');
      onOverviewUpdated(data as AdminOverview);
      setEditingUser(null);
      onNotify('مشخصات و سهمیه کاربر با موفقیت به‌روزرسانی شد.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در ذخیره تغییرات کاربر.', true);
    } finally {
      setSavingEdit(false);
    }
  };

  const segments: Array<{ id: SegmentFilter; label: string; count: number }> = [
    { id: 'all', label: 'همه', count: overview.totalUsers },
    { id: 'student', label: 'دانشجو', count: overview.studentUsers },
    { id: 'researcher', label: 'پژوهشگر/استاد', count: overview.researcherUsers },
    { id: 'admin', label: 'مدیران', count: overview.users.filter((u) => u.role === 'admin').length },
    { id: 'disabled', label: 'مسدودشده', count: overview.disabledUsers },
  ];

  return (
    <div className="space-y-4">
      {/* Search, segments & create action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-64 max-w-full">
            <Search className="pointer-events-none absolute top-1/2 right-3 h-4 w-4 -translate-y-1/2 text-[#7E7794]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو نام، دانشگاه، رشته..."
              className="h-9.5 w-full rounded-xl border border-[#DDD7EB] bg-[#FAF8FE] pr-9 pl-3 text-[12.5px] focus:border-[#7C3AED] focus:bg-white focus:outline-none dark:border-[#2E2942] dark:bg-[#1C1829] dark:text-[#F1EFF8]"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-[#F4F0FB] p-1 dark:bg-[#1F1B2E]">
            {segments.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setSegment(s.id)}
                className={`rounded-lg px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                  segment === s.id
                    ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#2E244C] dark:text-[#EDE9FE]'
                    : 'text-[#625B77] hover:text-[#1D192B] dark:text-[#ABA4BE]'
                }`}
              >
                {s.label} ({formatPersianNumber(s.count)})
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex h-9.5 items-center gap-1.5 rounded-xl bg-[#6D28D9] px-3.5 text-[12.5px] font-semibold text-white transition-colors hover:bg-[#5B21B6] dark:bg-[#7C3AED] dark:hover:bg-[#6D28D9]"
        >
          <UserPlus className="h-4 w-4" />
          <span>ایجاد حساب کاربری</span>
        </button>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="overflow-x-auto">
          <table className="w-full text-right text-[12.5px]">
            <thead className="border-b border-[#EFEBF7] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
              <tr>
                <th className="px-4 py-3 font-semibold whitespace-nowrap">کاربر و شناسه</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">نوع پنل و وضعیت علمی</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">اشتراک فعال</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">مصرف امروز / کل</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">مالی و پرداختی</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">سقف مؤثر</th>
                <th className="px-3 py-3 font-semibold whitespace-nowrap">وضعیت حساب</th>
                <th className="px-4 py-3 text-left font-semibold whitespace-nowrap">اقدامات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-10 text-center text-[13px] text-[#7D7692]">
                    کاربری با فیلتر فعلی یافت نشد.
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  const isEnvAdmin = Boolean(u.isEnvAdmin);
                  const pct =
                    u.effectiveTokenLimit > 0
                      ? Math.min(100, Math.round((u.todayTokens / u.effectiveTokenLimit) * 100))
                      : 0;
                  return (
                    <tr
                      key={u.id}
                      className="transition-colors hover:bg-[#FAF8FE] dark:hover:bg-[#1C182A]"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-[#1A1626] dark:text-[#F4F2FA]">
                          {u.name}
                          {u.role === 'admin' && (
                            <span className="mr-1.5 text-[11px] font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                              · مدیر
                            </span>
                          )}
                          {isSelf && (
                            <span className="mr-1 text-[11px] font-normal text-[#7A7290]">(شما)</span>
                          )}
                        </div>
                        <div dir="ltr" className="text-right font-mono text-[11px] text-[#736B88] dark:text-[#9D95B4]">
                          {u.username || u.email || u.id}
                        </div>
                      </td>

                      <td className="px-3 py-3 text-[12px]">
                        <div className="font-medium text-[#37304A] dark:text-[#DFDBF0]">
                          {u.role === 'admin'
                            ? 'حساب مدیریتی'
                            : u.accountType === 'researcher'
                              ? 'پژوهشگر / استاد'
                              : 'دانشجو'}
                        </div>
                        {u.profile?.university && (
                          <div className="max-w-[200px] truncate text-[11px] text-[#756D8A] dark:text-[#9D95B4]">
                            {u.profile.academicLevel} · {u.profile.university}
                          </div>
                        )}
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-[12px]">
                        {u.subscription ? (
                          <div>
                            <div className="font-medium text-[#4C1D95] dark:text-[#DDD6FE]">
                              {u.subscription.planName}
                            </div>
                            <div className="text-[11px] text-[#7A7290]">
                              {u.subscription.status === 'active'
                                ? 'فعال'
                                : u.subscription.status === 'trial'
                                  ? 'آزمایشی'
                                  : u.subscription.status === 'expired'
                                    ? 'منقضی'
                                    : 'لغو شده'}
                            </div>
                          </div>
                        ) : (
                          <span className="text-[#88819D]">پیش‌فرض</span>
                        )}
                      </td>

                      <td className="px-3 py-3 tabular-nums whitespace-nowrap">
                        <div className="font-medium text-[#1A1626] dark:text-[#F4F2FA]">
                          {formatPersianNumber(u.todayTokens)} توکن ({formatPersianNumber(pct)}٪)
                        </div>
                        <div className="text-[11px] text-[#78708D] dark:text-[#9D95B4]">
                          کل: {formatPersianNumber(u.allTimeTokens)} توکن · {formatPersianNumber(u.allTimeRequests)} درخواست
                        </div>
                      </td>

                      <td className="px-3 py-3 tabular-nums whitespace-nowrap text-[12px]">
                        <div className="font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                          {formatPersianNumber(u.totalPaidToman)} تومان
                        </div>
                        <div className="text-[11px] text-[#78708D] dark:text-[#9D95B4]">
                          {formatPersianNumber(u.paidPurchasesCount)} موفق
                          {u.pendingAmountToman > 0
                            ? ` · ${formatPersianNumber(u.pendingAmountToman)} در انتظار`
                            : ''}
                        </div>
                      </td>

                      <td className="px-3 py-3 tabular-nums whitespace-nowrap text-[12px]">
                        <div>{formatPersianNumber(u.effectiveTokenLimit)} توکن</div>
                        <div className="text-[11px] text-[#78708D] dark:text-[#9D95B4]">
                          {formatPersianNumber(u.effectiveRequestLimit)} درخواست
                          {u.customTokenLimit || u.customRequestLimit ? ' · سفارشی' : ''}
                        </div>
                      </td>

                      <td className="px-3 py-3 whitespace-nowrap text-[12px]">
                        {u.disabled ? (
                          <span className="inline-flex items-center gap-1 font-medium text-rose-700 dark:text-rose-400">
                            <Ban className="h-3.5 w-3.5" />
                            <span>مسدود</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>فعال</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-left whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenDossier(u.id)}
                            className="rounded-lg bg-[#EDE9FE] px-2.5 py-1 text-[11.5px] font-semibold text-[#4C1D95] transition-colors hover:bg-[#DDD6FE] dark:bg-[#2B214A] dark:text-[#DDD6FE]"
                          >
                            پرونده کاربر
                          </button>
                          {!isEnvAdmin && (
                            <button
                              type="button"
                              onClick={() => openEditModal(u)}
                              className="rounded-lg border border-[#DCD6EA] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4C1D95] transition-colors hover:border-[#8B5CF6] dark:border-[#322C47] dark:bg-[#1E1A2C] dark:text-[#DDD6FE]"
                            >
                              ویرایش
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId === u.id}
                            onClick={() => void handleResetUsage(u.id)}
                            title="صفر کردن مصرف امروز"
                            className="rounded-lg p-1.5 text-[#68607D] hover:bg-[#EFEBF8] hover:text-[#5B21B6] disabled:opacity-50 dark:text-[#ABA4BE] dark:hover:bg-[#262138]"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                          </button>
                          {!isEnvAdmin && (
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() => void handleRevokeSessions(u.id)}
                              title="خروج اجباری (لغو تمام نشست‌ها)"
                              className="rounded-lg p-1.5 text-[#68607D] hover:bg-[#EFEBF8] hover:text-[#5B21B6] disabled:opacity-50 dark:text-[#ABA4BE] dark:hover:bg-[#262138]"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                          )}
                          {!isEnvAdmin && !isSelf && (
                            <button
                              type="button"
                              disabled={busyId === u.id}
                              onClick={() =>
                                void handleQuickPatch(
                                  u.id,
                                  { disabled: !u.disabled },
                                  u.disabled ? 'حساب کاربر فعال شد.' : 'حساب کاربر مسدود شد.',
                                )
                              }
                              title={u.disabled ? 'فعال‌سازی حساب' : 'مسدودسازی حساب'}
                              className="rounded-lg p-1.5 text-[#68607D] hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50 dark:text-[#ABA4BE] dark:hover:bg-rose-950/30"
                            >
                              {u.disabled ? (
                                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                              ) : (
                                <Ban className="h-3.5 w-3.5" />
                              )}
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create User Modal */}
      {createOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
          onClick={() => setCreateOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[480px] rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                ایجاد حساب کاربری جدید
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg p-1 text-[#736B88] hover:bg-[#F2EEF9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نام و نام خانوادگی</label>
                  <input
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="مثلاً سارا کریمی"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نام کاربری یا ایمیل</label>
                  <input
                    required
                    dir="ltr"
                    value={newIdentifier}
                    onChange={(e) => setNewIdentifier(e.target.value)}
                    placeholder="sara.karimi"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">رمز عبور (حداقل ۸ کاراکتر)</label>
                  <input
                    required
                    minLength={8}
                    type="password"
                    dir="ltr"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نوع پنل و نقش</label>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={newAccountType}
                      onChange={(e) => setNewAccountType(e.target.value as AccountType)}
                      className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="student">دانشجو</option>
                      <option value="researcher">پژوهشگر</option>
                    </select>
                    <select
                      value={newRole}
                      onChange={(e) => setNewRole(e.target.value as 'user' | 'admin')}
                      className="h-9.5 rounded-xl border border-[#DCD6EA] bg-white px-2 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                    >
                      <option value="user">کاربر</option>
                      <option value="admin">مدیر</option>
                    </select>
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">دانشگاه (اختیاری)</label>
                  <input
                    value={newUniversity}
                    onChange={(e) => setNewUniversity(e.target.value)}
                    placeholder="دانشگاه تهران"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">رشته (اختیاری)</label>
                  <input
                    value={newMajor}
                    onChange={(e) => setNewMajor(e.target.value)}
                    placeholder="مهندسی کامپیوتر"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="h-9.5 rounded-xl border border-[#DCD6EA] px-4 text-[12.5px] font-medium"
                >
                  انصراف
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
                >
                  {creating ? 'در حال ایجاد...' : 'ایجاد حساب'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {editingUser && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]"
          onClick={() => setEditingUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-[540px] overflow-y-auto rounded-2xl border border-[#E5E0F0] bg-white p-5 shadow-2xl dark:border-[#2C273F] dark:bg-[#171422]"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h3 className="text-[15px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
                  مدیریت و ویرایش کاربر: {editingUser.name}
                </h3>
                <p dir="ltr" className="text-right font-mono text-[11px] text-[#736B88]">
                  {editingUser.username || editingUser.email || editingUser.id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg p-1 text-[#736B88] hover:bg-[#F2EEF9]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نام نمایشی</label>
                  <input
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نوع پنل</label>
                  <select
                    value={editAccountType}
                    onChange={(e) => setEditAccountType(e.target.value as AccountType)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  >
                    <option value="student">دانشجو</option>
                    <option value="researcher">پژوهشگر / استاد</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">نقش سیستمی</label>
                  <select
                    value={editRole}
                    disabled={editingUser.id === currentUser.id}
                    onChange={(e) => setEditRole(e.target.value as 'user' | 'admin')}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-2.5 text-[12.5px] focus:border-[#7C3AED] focus:outline-none disabled:opacity-50 dark:border-[#322C47] dark:bg-[#1C1829]"
                  >
                    <option value="user">کاربر عادی</option>
                    <option value="admin">مدیر سیستم</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">دانشگاه / مؤسسه</label>
                  <input
                    value={editUniversity}
                    onChange={(e) => setEditUniversity(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">مقطع / مرتبه علمی</label>
                  <input
                    value={editLevel}
                    onChange={(e) => setEditLevel(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">رشته</label>
                  <input
                    value={editMajor}
                    onChange={(e) => setEditMajor(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">گرایش</label>
                  <input
                    value={editSpec}
                    onChange={(e) => setEditSpec(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-[12px] font-medium">وضعیت تحصیلی</label>
                  <input
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value)}
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-[13px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">سقف توکن سفارشی</label>
                  <input
                    type="number"
                    min={1000}
                    dir="ltr"
                    value={editTokenLimit}
                    onChange={(e) => setEditTokenLimit(e.target.value)}
                    placeholder="پیش‌فرض"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[12px] font-medium">سقف درخواست سفارشی</label>
                  <input
                    type="number"
                    min={1}
                    dir="ltr"
                    value={editRequestLimit}
                    onChange={(e) => setEditRequestLimit(e.target.value)}
                    placeholder="پیش‌فرض"
                    className="h-9.5 w-full rounded-xl border border-[#DCD6EA] bg-white px-3 text-left font-mono text-[12.5px] focus:border-[#7C3AED] focus:outline-none dark:border-[#322C47] dark:bg-[#1C1829]"
                  />
                </div>
              </div>

              {editingUser.id !== currentUser.id && (
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#E5E0F0] bg-[#FAF8FE] px-3 py-2 text-[12.5px] dark:border-[#2C273F] dark:bg-[#1C1829]">
                  <input
                    type="checkbox"
                    checked={editDisabled}
                    onChange={(e) => setEditDisabled(e.target.checked)}
                    className="accent-[#6D28D9]"
                  />
                  <span>مسدودسازی دسترسی کاربر (همه نشست‌ها باطل می‌شوند)</span>
                </label>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEBF7] pt-3 dark:border-[#2B253E]">
                {editingUser.id !== currentUser.id ? (
                  confirmDeleteUserId === editingUser.id ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleDeleteUser(editingUser.id)}
                        className="inline-flex h-9 items-center gap-1 rounded-xl bg-rose-600 px-3 text-[12px] font-semibold text-white hover:bg-rose-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>تأیید حذف دائمی</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteUserId(null)}
                        className="text-[12px] text-[#736B88]"
                      >
                        انصراف
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteUserId(editingUser.id)}
                      className="inline-flex items-center gap-1 text-[12px] font-medium text-rose-600 hover:underline dark:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف حساب کاربر</span>
                    </button>
                  )
                ) : (
                  <span className="inline-flex items-center gap-1 text-[11.5px] text-[#78708D]">
                    <Shield className="h-3.5 w-3.5" />
                    <span>حساب مدیر فعال</span>
                  </span>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditingUser(null)}
                    className="h-9.5 rounded-xl border border-[#DCD6EA] px-4 text-[12.5px] font-medium"
                  >
                    بستن
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="h-9.5 rounded-xl bg-[#6D28D9] px-4 text-[12.5px] font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-60"
                  >
                    {savingEdit ? 'در حال ذخیره...' : 'ذخیره تغییرات'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
