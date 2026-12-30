import { useState } from 'react';
import { LockKeyhole, Pencil, ShieldCheck } from 'lucide-react';
import type { AuthUser, UserServiceDesk } from '../../types';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';
import { resolveEffectiveUserSubscription } from '../../utils/subscriptionAccess';
import type { LegalDocId } from '../LegalPageView';

interface UserProfileSecurityTabProps {
  user: AuthUser;
  desk: UserServiceDesk;
  onEditProfile: () => void;
  onOpenLegalDoc: (docId: LegalDocId) => void;
  onDeskUpdated: (next: UserServiceDesk) => void;
  onNotify: (msg: string, isError?: boolean) => void;
  onOpenSubscriptions?: () => void;
}

export function UserProfileSecurityTab({
  user,
  desk,
  onEditProfile,
  onOpenLegalDoc,
  onDeskUpdated,
  onNotify,
  onOpenSubscriptions,
}: UserProfileSecurityTabProps) {
  const [revoking, setRevoking] = useState(false);
  const isResearcher = user.accountType === 'researcher';
  const profile = user.profile;
  const effectiveSub = resolveEffectiveUserSubscription(user, desk.activePlan, desk.subscription);

  const handleRevokeOtherSessions = async () => {
    if (revoking) return;
    setRevoking(true);
    try {
      const res = await fetch('/api/account/sessions/revoke-others', {
        method: 'POST',
        headers: authHeaders(),
        credentials: 'same-origin',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'خطا در بستن سایر نشست‌ها.');
      }
      if (data.serviceDesk) {
        onDeskUpdated(data.serviceDesk as UserServiceDesk);
      }
      onNotify(
        data.removed > 0
          ? `${formatPersianNumber(data.removed)} نشست دیگر با موفقیت بسته شد.`
          : 'در حال حاضر فقط همین نشست روی حساب شما فعال است.',
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'خطا در مدیریت نشست‌ها.', true);
    } finally {
      setRevoking(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
      {/* Complete Academic & Identity Dossier */}
      <section className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
        <div className="flex items-center justify-between gap-2 border-b border-[#EFEBF7] pb-3 dark:border-[#262236]">
          <div>
            <h2 className="text-[15.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
              پرونده هویتی و علمی ثبت‌شده
            </h2>
            <p className="mt-0.5 text-[12px] text-[#736B88] dark:text-[#9D95B4]">
              مشخصات فردی، دانشگاهی و پژوهشی ثبت‌شده هنگام ایجاد یا ویرایش حساب
            </p>
          </div>
          {user.role !== 'admin' && (
            <button
              type="button"
              onClick={onEditProfile}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD6EA] px-3 text-[12px] font-semibold text-[#5B21B6] transition-colors hover:border-[#C4B5FD] hover:bg-[#F7F3FE] dark:border-[#342E4B] dark:text-[#C4B5FD] dark:hover:bg-[#221A3B]"
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>ویرایش اطلاعات</span>
            </button>
          )}
        </div>

        <dl className="mt-3 divide-y divide-[#F2EEF9] text-[13px] dark:divide-[#242034]">
          <InfoRow label="نام و نام خانوادگی" value={user.name} />
          <InfoRow
            label="شناسه کاربری / ایمیل"
            value={user.username || user.email}
            ltr
          />
          <InfoRow
            label="نوع حساب و پنل"
            value={
              user.role === 'admin'
                ? 'مدیر سیستم'
                : isResearcher
                  ? 'پژوهشگر / استاد (میز کار پژوهشگر)'
                  : 'دانشجو (میز کار دانشجو)'
            }
          />
          <InfoRow
            label="نوع اشتراک فعال"
            value={
              effectiveSub.isFree
                ? `${effectiveSub.badgeLabel} (${effectiveSub.planName})`
                : `${effectiveSub.badgeLabel} — ${effectiveSub.planName}`
            }
          />
          {!effectiveSub.isFree && effectiveSub.expiresAt && (
            <InfoRow
              label="اعتبار اشتراک"
              value={new Date(effectiveSub.expiresAt).toLocaleDateString('fa-IR')}
            />
          )}
          <InfoRow
            label={isResearcher ? 'مرتبه علمی' : 'مقطع تحصیلی'}
            value={profile?.academicLevel || 'ثبت نشده'}
          />
          <InfoRow label="وضعیت تحصیلی / شغلی" value={profile?.educationStatus || 'ثبت نشده'} />
          <InfoRow label="دانشگاه / مؤسسه" value={profile?.university || 'ثبت نشده'} />
          <InfoRow label="رشته" value={profile?.major || 'ثبت نشده'} />
          <InfoRow label="گرایش / تخصص" value={profile?.specialization || 'ثبت نشده'} />
          <InfoRow label="سال ورود / فراغت" value={profile?.entryYear || 'ثبت نشده'} />
          <InfoRow
            label={isResearcher ? 'ORCID / کد پژوهشی' : 'شماره دانشجویی'}
            value={profile?.academicCode || 'ثبت نشده'}
            ltr={Boolean(profile?.academicCode)}
          />
          <InfoRow
            label="کد ملی / شناسه هویتی"
            value={profile?.nationalIdMasked || 'ثبت نشده'}
            ltr={Boolean(profile?.nationalIdMasked)}
          />
          <InfoRow
            label="شماره تماس همراه"
            value={profile?.phone || 'ثبت نشده'}
            ltr={Boolean(profile?.phone)}
          />
          <InfoRow
            label="تاریخ عضویت"
            value={new Date(user.createdAt).toLocaleDateString('fa-IR')}
          />
          <InfoRow
            label="تأییدیه قوانین و حریم خصوصی"
            value={
              user.acceptedLegalAt
                ? `${new Date(user.acceptedLegalAt).toLocaleDateString('fa-IR')} (نسخه ${user.acceptedLegalVersion || '1.0'})`
                : 'تأیید پیش‌فرض'
            }
          />
        </dl>
        {onOpenSubscriptions && user.role !== 'admin' && (
          <div className="mt-4 flex justify-end border-t border-[#F2EEF9] pt-3 dark:border-[#242034]">
            <button
              type="button"
              onClick={onOpenSubscriptions}
              className="rounded-xl border border-[#DCD6EA] bg-[#FAF8FE] px-3.5 py-2 text-[12px] font-semibold text-[#5B21B6] transition-colors hover:border-[#C4B5FD] hover:bg-[#F1ECFC] dark:border-[#342E4B] dark:bg-[#1E1A2D] dark:text-[#C4B5FD]"
            >
              مشاهده تعرفه‌ها و تغییر / ارتقای اشتراک
            </button>
          </div>
        )}
      </section>

      {/* Session Security & Transparency */}
      <aside className="space-y-4">
        <div className="rounded-2xl border border-[#E5E0F0] bg-white p-5 dark:border-[#2C273F] dark:bg-[#171422]">
          <div className="flex items-center gap-2 text-[14.5px] font-bold text-[#1A1626] dark:text-[#F4F2FA]">
            <LockKeyhole className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
            <span>امنیت حساب و نشست‌های فعال</span>
          </div>
          <p className="mt-1.5 text-[12px] leading-relaxed text-[#736B88] dark:text-[#9D95B4]">
            مدیریت دستگاه‌ها و نشست‌های متصل به حساب کاربری شما در سرور
          </p>

          <dl className="mt-4 divide-y divide-[#F2EEF9] text-[12.5px] dark:divide-[#242034]">
            <InfoRow
              label="نشست‌های فعال هم‌زمان"
              value={`${formatPersianNumber(desk.operational.activeSessionsCount)} نشست`}
            />
            <InfoRow
              label="گفت‌وگوهای ذخیره‌شده در سرور"
              value={`${formatPersianNumber(desk.operational.workspaceChatsCount)} گفت‌وگو`}
            />
            <InfoRow
              label="کتابخانه‌های همگام‌سازی‌شده"
              value={`${formatPersianNumber(desk.operational.workspaceLibrariesCount)} کتابخانه`}
            />
          </dl>

          <button
            type="button"
            onClick={() => void handleRevokeOtherSessions()}
            disabled={revoking || desk.operational.activeSessionsCount <= 1}
            className="mt-4 w-full rounded-xl border border-[#DCD6EA] bg-[#FAF9FD] px-4 py-2.5 text-[12.5px] font-semibold text-[#4C1D95] transition-colors hover:border-[#C4B5FD] hover:bg-[#F3EFFD] disabled:cursor-not-allowed disabled:opacity-55 dark:border-[#342E4B] dark:bg-[#1C1829] dark:text-[#DDD6FE]"
          >
            {revoking
              ? 'در حال بررسی...'
              : desk.operational.activeSessionsCount <= 1
                ? 'فقط نشست فعلی روی حساب فعال است'
                : 'بستن تمام سایر نشست‌های فعال'}
          </button>
        </div>

        <div className="rounded-2xl border border-[#E5E0F0] bg-[#F7F4FC] p-5 text-[12.5px] leading-[1.75] text-[#554E6A] dark:border-[#2C273F] dark:bg-[#1A1627] dark:text-[#ABA4BE]">
          <div className="mb-1.5 flex items-center gap-1.5 font-bold text-[#3B157A] dark:text-[#DDD6FE]">
            <ShieldCheck className="h-4 w-4 text-[#6D28D9] dark:text-[#C4B5FD]" />
            <span>اسناد حقوقی، حریم خصوصی و شفافیت</span>
          </div>
          <p>
            داده‌های علمی، فاکتورها و تاریخچه مصرف شما به صورت مجزا برای حساب خودتان نگهداری می‌شود و پاسخ‌های مدل‌ها نیازمند بازبینی نهایی پژوهشگر است.
          </p>
          <div className="mt-3 flex flex-wrap gap-3 font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
            <a
              href="/privacy"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('privacy');
              }}
              className="hover:underline"
            >
              حریم خصوصی
            </a>
            <a
              href="/rules"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('rules');
              }}
              className="hover:underline"
            >
              قوانین و ضوابط
            </a>
            <a
              href="/terms"
              onClick={(e) => {
                e.preventDefault();
                onOpenLegalDoc('terms');
              }}
              className="hover:underline"
            >
              شرایط استفاده
            </a>
          </div>
        </div>
      </aside>
    </div>
  );
}

function InfoRow({ label, value, ltr }: { label: string; value: string; ltr?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3 py-2.5">
      <dt className="shrink-0 text-[#7A7290] dark:text-[#9A92B0]">{label}</dt>
      <dd
        dir={ltr ? 'ltr' : undefined}
        className={`truncate font-medium text-[#1F1A2E] dark:text-[#ECEAF5] ${ltr ? 'font-mono text-[12px]' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}
