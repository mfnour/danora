import { useEffect, useRef, useState } from 'react';
import { authHeaders } from '../../utils/authSession';
import { formatPersianNumber } from '../../utils/articleLogic';

type Policy = {
  globalBudgetToman: number; freeUserBudgetToman: number; adminBudgetToman: number;
  paidRevenueFraction: number; maxInputTokens: number; maxOutputTokens: number;
  fxSafetyMarginPct: number; tomanPerUsd?: number; models: Record<string, unknown>;
};
type Snapshot = {
  configured: boolean; policy: Policy | null; globalBudgetToman: number;
  globalSpentOrReservedToman: number; unreportedCount: number; customerTotalToman?: number; serviceFeePct?:number; taxPct?:number;
  exchange: { buyToman: number; effectiveTomanPerUsd: number; fetchedAt: number; source: string } | null;
};
const suggested: Policy = {
  globalBudgetToman: 1000000, freeUserBudgetToman: 0, adminBudgetToman: 100000,
  paidRevenueFraction: .4, maxInputTokens: 24000, maxOutputTokens: 2048,
  fxSafetyMarginPct: 10, models: {},
};
export function AdminAiCostPanel() {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null);
  const [policy, setPolicy] = useState<Policy>(suggested);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const dirty = useRef(false);
  async function refresh() {
    try {
      const res = await fetch('/api/admin/ai-costs', { headers: authHeaders(), credentials: 'same-origin', cache: 'no-store' });
      if (!res.ok) throw new Error('دفتر هزینه در دسترس نیست.');
      const data: Snapshot = await res.json();
      setSnapshot(data);
      if (!dirty.current && data.policy) setPolicy({ ...suggested, ...data.policy });
      setError('');
    } catch { setSnapshot(null); setError('نرخ یا دفتر هزینه در دسترس نیست؛ پردازش جدید در صورت نبود داده معتبر مسدود می‌شود.'); }
  }
  useEffect(() => {
    void refresh();
    const timer = window.setInterval(() => void refresh(), 30_000);
    return () => window.clearInterval(timer);
  }, []);
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/ai-cost-policy', {
        method:'PUT', headers:authHeaders({'Content-Type':'application/json'}), credentials:'same-origin',
        body:JSON.stringify(policy),
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'ذخیره سیاست ناموفق بود.');
      dirty.current = false;
      await refresh();
    } catch (e) { setError(e instanceof Error ? e.message : 'ذخیره سیاست ناموفق بود.'); }
    finally { setSaving(false); }
  }
  function input(label: string, field: keyof Omit<Policy, 'models'>, step=1, min=0, max?:number) {
    return <label className="flex flex-col gap-1 text-xs text-[#605877] dark:text-[#D4CDE5]">
      {label}<input type="number" required={field !== 'tomanPerUsd'} min={min} max={max} step={step} value={policy[field] ?? ''}
        onChange={e => { dirty.current = true; setPolicy(p => ({...p,[field]: e.target.value === '' && field==='tomanPerUsd' ? undefined : Number(e.target.value)})); }}
        className="rounded-lg border border-[#DCD6EA] bg-[#FAF8FE] p-2 text-[#1A1626] dark:bg-[#211B31] dark:text-white" />
    </label>;
  }
  return <section className="rounded-2xl border border-[#E5E0F0] bg-white p-4 dark:border-[#2C273F] dark:bg-[#171422]">
    <h3 className="text-sm font-bold">کنترل هزینه هوش مصنوعی و نرخ زنده تتر</h3>
    <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4 text-sm">
      <div>نرخ خرید تتر<br /><b>{snapshot?.exchange ? formatPersianNumber(snapshot.exchange.buyToman)+' تومان' : 'ناموجود'}</b></div>
      <div>نرخ محاسباتی<br /><b>{snapshot?.exchange ? formatPersianNumber(snapshot.exchange.effectiveTomanPerUsd)+' تومان' : 'ناموجود'}</b></div>
      <div>هزینه یا رزرو داخلی ۳۰ روزه<br /><b>{snapshot ? formatPersianNumber(snapshot.globalSpentOrReservedToman)+' تومان' : 'ناموجود'}</b></div>
      <div>بدون تسویه قطعی<br /><b>{snapshot ? formatPersianNumber(snapshot.unreportedCount) : 'ناموجود'}</b></div>
    </div>
    {snapshot && <p className="mt-2 text-xs">مصرف یا رزرو کاربران: {formatPersianNumber(snapshot.customerTotalToman ?? 0)} تومان · کارمزد {snapshot.serviceFeePct ?? 7}٪ · مالیات {snapshot.taxPct ?? 10}٪</p>}
    {snapshot?.exchange && <p className="mt-2 text-xs text-[#736B88]">بازار والکس · {new Date(snapshot.exchange.fetchedAt).toLocaleTimeString('fa-IR')} · به‌روزرسانی هر ۳۰ ثانیه</p>}
    {!snapshot?.configured && <p className="mt-3 text-amber-700 text-sm">سیاست هنوز فعال نشده است. مقادیر زیر پیشنهادی و بدون اثر هستند تا ذخیره کنید.</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-700">{error}</p>}
    <form className="mt-4" onSubmit={save}>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {input('سقف کل ۳۰ روزه (تومان)', 'globalBudgetToman',1,1)}
        {input('سقف هر کاربر رایگان (تومان)', 'freeUserBudgetToman')}
        {input('سقف حساب مدیر (تومان)', 'adminBudgetToman')}
        {input('سهم هزینه از درآمد پلن (۰ تا ۱)', 'paidRevenueFraction',.01,.01,1)}
        {input('حداکثر توکن ورودی هر درخواست','maxInputTokens',1,1)}
        {input('حداکثر توکن خروجی هر درخواست','maxOutputTokens',1,1)}
        {input('حاشیه ایمنی تبدیل ارز (%)','fxSafetyMarginPct',1,0,100)}
        {input('کف نرخ واقعی شارژ (تومان، اختیاری)','tomanPerUsd',1,1)}
      </div>
      <button type="submit" disabled={saving} className="mt-4 rounded-lg bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">{saving?'در حال ذخیره…':'ذخیره سیاست بودجه'}</button>
      <p className="mt-2 text-xs text-[#736B88]">هر درخواست با تعرفه معتبر، سقف خروجی و بودجه باقی‌مانده کنترل می‌شود. نبود قیمت معتبر باعث توقف درخواست جدید است. هزینه قطعی در صورت دریافت usage و گرنه سقف رزرو ثبت می‌شود.</p>
    </form>
  </section>;
}
