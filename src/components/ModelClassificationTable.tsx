import { useMemo, useState } from 'react';
import { Check, Lock, MessageSquarePlus, Sparkles } from 'lucide-react';
import type { AIModelConfig, ModelTierId, PowerTier } from '../types';
import { AI_MODELS, getModelConfig, POWER_TIERS } from '../data/defaults';

const POWER_BAR_COLOR: Record<PowerTier, string> = {
  عالی: 'bg-[#6D28D9] dark:bg-[#8B5CF6]',
  خوب: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
  متوسط: 'bg-[#8B5CF6] dark:bg-[#9E8CE8]',
  سبک: 'bg-[#A78BFA] dark:bg-[#7A6CA8]',
  کم: 'bg-[#C4B5FD] dark:bg-[#5E5485]',
};

const POWER_TEXT_COLOR: Record<PowerTier, string> = {
  عالی: 'text-[#4C1D95] dark:text-[#EDE9FE]',
  خوب: 'text-[#5B21B6] dark:text-[#DDD6FE]',
  متوسط: 'text-[#6D28D9] dark:text-[#C4B5FD]',
  سبک: 'text-[#5A5270] dark:text-[#B9B2CE]',
  کم: 'text-[#736B88] dark:text-[#9D95B4]',
};

export function PowerMeter({
  tier,
  rank,
  compact = false,
}: {
  tier: PowerTier;
  rank: 1 | 2 | 3 | 4 | 5;
  compact?: boolean;
}) {
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span
        className="inline-flex items-center gap-0.5"
        aria-hidden="true"
      >
        {[1, 2, 3, 4, 5].map((step) => (
          <span
            key={step}
            className={`rounded-xs ${compact ? 'h-2 w-1.5' : 'h-2.5 w-2'} ${
              step <= rank
                ? POWER_BAR_COLOR[tier]
                : 'bg-[#E9E4F2] dark:bg-[#2B253E]'
            }`}
          />
        ))}
      </span>
      <span className={`font-semibold ${compact ? 'text-[11px]' : 'text-[12px]'} ${POWER_TEXT_COLOR[tier]}`}>
        {tier}
      </span>
    </span>
  );
}

interface ModelClassificationTableProps {
  selectedModelId?: ModelTierId;
  onSelectModel: (modelId: ModelTierId) => void;
  variant: 'popover' | 'full';
  actionLabel?: string;
  autoModeActive?: boolean;
  onSelectAutoMode?: () => void;
  autoRecommendation?: { modelId: ModelTierId; reason: string };
  disabledModels?: ModelTierId[];
  maxAllowedPowerRank?: 1 | 2 | 3 | 4 | 5;
  onUpgradePlan?: () => void;
}

export function ModelClassificationTable({
  selectedModelId,
  onSelectModel,
  variant,
  actionLabel = 'انتخاب',
  autoModeActive = false,
  onSelectAutoMode,
  autoRecommendation,
  disabledModels = [],
  maxAllowedPowerRank = 5,
  onUpgradePlan,
}: ModelClassificationTableProps) {
  const [tierFilter, setTierFilter] = useState<'all' | PowerTier>('all');
  const disabledSet = useMemo(() => new Set(disabledModels), [disabledModels]);

  const filteredModels = useMemo(() => {
    if (tierFilter === 'all') return AI_MODELS;
    return AI_MODELS.filter((m) => m.powerTier === tierFilter);
  }, [tierFilter]);

  const isPopover = variant === 'popover';
  const recommendedCfg = autoRecommendation
    ? getModelConfig(autoRecommendation.modelId)
    : undefined;

  return (
    <div className={isPopover ? 'flex flex-col w-full min-w-0' : 'space-y-3 w-full min-w-0'}>
      {/* Automatic Mode Selector Banner */}
      {onSelectAutoMode && (
        <div className={isPopover ? 'border-b border-[#EFEBF7] px-3 py-2.5 dark:border-[#2B253E]' : ''}>
          <button
            type="button"
            onClick={onSelectAutoMode}
            className={`flex w-full items-start justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-right transition-colors ${
              autoModeActive
                ? 'border-[#8B5CF6] bg-[#F3EEFD] dark:border-[#7C3AED] dark:bg-[#2A2044]'
                : 'border-[#E5E0F0] bg-[#FAF8FE] hover:border-[#C4B5FD] dark:border-[#2C273F] dark:bg-[#181524]'
            }`}
          >
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-[13px] font-bold text-[#4C1D95] dark:text-[#EDE9FE]">
                  <Sparkles className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">حالت خودکار (انتخاب هوشمند مدل و سطح)</span>
                </span>
                {recommendedCfg && (
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    <span aria-hidden="true" className="text-[#C7C0D6]">·</span>
                    <span
                      dir="ltr"
                      className="font-mono text-[11.5px] font-semibold text-[#5B21B6] dark:text-[#DDD6FE]"
                    >
                      {recommendedCfg.name}
                    </span>
                    <PowerMeter tier={recommendedCfg.powerTier} rank={recommendedCfg.powerRank} compact />
                  </div>
                )}
              </div>
              <p className="mt-1 text-[11.5px] leading-relaxed text-[#665F7B] dark:text-[#A9A2BD]">
                {autoRecommendation?.reason ||
                  'بر اساس نوع پرامپت (داوری، نگارش تخصصی، بازنویسی، خلاصه‌سازی یا فایل‌های پیوست) بهترین مدل، سطح و قدرت به‌صورت خودکار انتخاب می‌شود.'}
              </p>
            </div>
            {autoModeActive && (
              <span className="mt-0.5 inline-flex shrink-0 items-center gap-1 text-[11.5px] font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
                <Check className="h-4 w-4" />
                <span>فعال</span>
              </span>
            )}
          </button>
        </div>
      )}

      {/* Power range filter bar */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2.5 ${
          isPopover
            ? 'border-b border-[#EFEBF7] px-3 py-2.5 dark:border-[#2B253E]'
            : ''
        }`}
      >
        <div
          role="tablist"
          aria-label="فیلتر بر اساس رنج قدرت مدل"
          className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EEF9] p-0.5 dark:bg-[#1E1A2C]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tierFilter === 'all'}
            onClick={() => setTierFilter('all')}
            className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
              tierFilter === 'all'
                ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#2F264A] dark:text-[#EDE9FE]'
                : 'text-[#5C5570] hover:text-[#1D192B] dark:text-[#A69FBB]'
            }`}
          >
            همه
          </button>
          {[...POWER_TIERS].reverse().map((tier) => (
            <button
              key={tier}
              type="button"
              role="tab"
              aria-selected={tierFilter === tier}
              onClick={() => setTierFilter(tier)}
              className={`rounded-md px-2.5 py-1 text-[11.5px] font-medium whitespace-nowrap transition-colors ${
                tierFilter === tier
                  ? 'bg-white text-[#4C1D95] shadow-sm dark:bg-[#2F264A] dark:text-[#EDE9FE]'
                  : 'text-[#5C5570] hover:text-[#1D192B] dark:text-[#A69FBB]'
              }`}
            >
              {tier}
            </button>
          ))}
        </div>

        {isPopover && (
          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#78708D] dark:text-[#9D95B4]">
            <span>هرچه سطح بالاتر، دقت بیشتر</span>
            {maxAllowedPowerRank < 5 && onUpgradePlan && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onUpgradePlan}
                  className="font-semibold text-[#6D28D9] hover:underline dark:text-[#C4B5FD]"
                >
                  ارتقا برای دسترسی به تمام مدل‌ها
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Desktop / wide table with horizontal scroll protection */}
      <div
        className={`hidden sm:block w-full min-w-0 ${
          isPopover
            ? 'overflow-y-auto'
            : 'overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#181524]'
        }`}
      >
        <div className="w-full overflow-x-auto">
          <table className="w-full min-w-[620px] text-right text-[12.5px]">
            <thead className="sticky top-0 z-10 border-b border-[#ECE7F4] bg-[#FAF8FE] text-[11.5px] text-[#6B6480] dark:border-[#2A243C] dark:bg-[#1B1829] dark:text-[#9F98B4]">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold whitespace-nowrap">نام مدل</th>
                <th className="px-3 py-2.5 font-semibold">کاربرد اصلی</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">سطح هوشمندی و دقت</th>
                <th className="px-3 py-2.5 font-semibold whitespace-nowrap">رنج قدرت</th>
                {!isPopover && (
                  <th className="px-3.5 py-2.5 text-left font-semibold whitespace-nowrap">
                    اقدام
                  </th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F2EEF9] dark:divide-[#252036]">
              {filteredModels.map((m) => (
                <ModelRow
                  key={m.id}
                  model={m}
                  active={m.id === selectedModelId}
                  disabled={disabledSet.has(m.id)}
                  lockedByPlan={m.powerRank > maxAllowedPowerRank}
                  isPopover={isPopover}
                  actionLabel={actionLabel}
                  onSelect={onSelectModel}
                  onUpgradePlan={onUpgradePlan}
                />
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Mobile card list */}
      <div
        className={`divide-y divide-[#F2EEF9] sm:hidden dark:divide-[#252036] w-full min-w-0 ${
          isPopover
            ? 'overflow-y-auto'
            : 'overflow-hidden rounded-2xl border border-[#E5E0F0] bg-white dark:border-[#2C273F] dark:bg-[#181524]'
        }`}
      >
        {filteredModels.map((m) => {
          const active = m.id === selectedModelId;
          const isAdminDisabled = disabledSet.has(m.id);
          const lockedByPlan = !isAdminDisabled && m.powerRank > maxAllowedPowerRank;
          const blocked = isAdminDisabled || lockedByPlan;
          return (
            <button
              key={m.id}
              type="button"
              disabled={isAdminDisabled || (lockedByPlan && !onUpgradePlan)}
              role={isPopover ? 'option' : undefined}
              aria-selected={isPopover ? active : undefined}
              onClick={() => {
                if (isAdminDisabled) return;
                if (lockedByPlan) {
                  onUpgradePlan?.();
                  return;
                }
                onSelectModel(m.id);
              }}
              className={`block w-full px-3.5 py-3 text-right transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                lockedByPlan
                  ? 'opacity-70 hover:bg-[#FAF8FE] dark:hover:bg-[#1F1B2E]'
                  : active
                    ? 'bg-[#F3EEFD] dark:bg-[#2A2044]'
                    : 'hover:bg-[#FAF8FE] dark:hover:bg-[#1F1B2E]'
              }`}
            >
              <div className="flex items-center justify-between gap-2 min-w-0">
                <span
                  dir="ltr"
                  className="font-mono text-[12.5px] font-semibold text-[#1A1626] dark:text-[#F4F2FA] truncate"
                >
                  {m.name}
                </span>
                <PowerMeter tier={m.powerTier} rank={m.powerRank} compact />
              </div>
              <p className="mt-1 text-[12px] text-[#554E6A] dark:text-[#B9B2CE] leading-relaxed">
                {m.coreUseCase}
              </p>
              <div className="mt-1 flex items-center justify-between text-[11.5px] text-[#756D8A] dark:text-[#9D95B4]">
                <span className="truncate">
                  {isAdminDisabled
                    ? 'غیرفعال توسط مدیر'
                    : lockedByPlan
                      ? 'نیازمند ارتقای اشتراک'
                      : m.intelligenceLevel}
                </span>
                {active && !blocked && (
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                    <Check className="h-3.5 w-3.5" />
                    <span>انتخاب‌شده</span>
                  </span>
                )}
                {lockedByPlan && (
                  <span className="inline-flex shrink-0 items-center gap-1 font-medium text-[#6D28D9] dark:text-[#C4B5FD]">
                    <Lock className="h-3 w-3" />
                    <span>ارتقای پلن</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ModelRow({
  model,
  active,
  disabled,
  lockedByPlan,
  isPopover,
  actionLabel,
  onSelect,
  onUpgradePlan,
}: {
  model: AIModelConfig;
  active: boolean;
  disabled: boolean;
  lockedByPlan: boolean;
  isPopover: boolean;
  actionLabel: string;
  onSelect: (id: ModelTierId) => void;
  onUpgradePlan?: () => void;
}) {
  const unavailable = disabled || lockedByPlan;
  return (
    <tr
      role={isPopover ? 'option' : undefined}
      aria-selected={isPopover ? active && !unavailable : undefined}
      aria-disabled={disabled || (lockedByPlan && !onUpgradePlan)}
      tabIndex={isPopover && (!unavailable || Boolean(onUpgradePlan)) ? 0 : undefined}
      onClick={() => {
        if (!isPopover || disabled) return;
        if (lockedByPlan) {
          onUpgradePlan?.();
          return;
        }
        onSelect(model.id);
      }}
      onKeyDown={(e) => {
        if (isPopover && !disabled && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          if (lockedByPlan) {
            onUpgradePlan?.();
          } else {
            onSelect(model.id);
          }
        }
      }}
      className={`transition-colors ${
        disabled
          ? 'opacity-50'
          : lockedByPlan
            ? `opacity-70 ${isPopover && onUpgradePlan ? 'cursor-pointer hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E]' : ''}`
            : isPopover
              ? 'cursor-pointer'
              : ''
      } ${
        active && !unavailable
          ? 'bg-[#F3EEFD] dark:bg-[#2A2044]'
          : !unavailable
            ? 'hover:bg-[#FAF8FE] dark:hover:bg-[#1E1A2E]'
            : ''
      }`}
    >
      <td className="px-3.5 py-2.5 whitespace-nowrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            dir="ltr"
            className="font-mono text-[12.5px] font-semibold text-[#1A1626] dark:text-[#F4F2FA]"
          >
            {model.name}
          </span>
          {active && isPopover && !unavailable && (
            <Check className="h-3.5 w-3.5 shrink-0 text-[#6D28D9] dark:text-[#C4B5FD]" />
          )}
          {lockedByPlan && !disabled && (
            <Lock className="h-3 w-3 shrink-0 text-[#867E9D] dark:text-[#9D95B4]" />
          )}
        </div>
      </td>
      <td className="px-3 py-2.5 text-[#4E4764] dark:text-[#CFC9E2]">
        {disabled
          ? 'این مدل موقتاً توسط مدیر غیرفعال شده است'
          : lockedByPlan
            ? `${model.coreUseCase} (نیازمند اشتراک بالاتر)`
            : model.coreUseCase}
      </td>
      <td className="px-3 py-2.5 text-[#3B344F] whitespace-nowrap tabular-nums dark:text-[#DFDBF0]">
        {model.intelligenceLevel}
      </td>
      <td className="px-3 py-2.5 whitespace-nowrap">
        <PowerMeter tier={model.powerTier} rank={model.powerRank} compact={isPopover} />
      </td>
      {!isPopover && (
        <td className="px-3.5 py-2.5 text-left whitespace-nowrap">
          {lockedByPlan && !disabled ? (
            <button
              type="button"
              disabled={!onUpgradePlan}
              onClick={() => onUpgradePlan?.()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCD6EA] bg-[#FAF8FE] px-2.5 py-1 text-[12px] font-medium text-[#6D28D9] transition-colors hover:bg-[#F1ECFC] disabled:opacity-50 dark:border-[#3A3256] dark:bg-[#231D38] dark:text-[#C4B5FD]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>ارتقای پلن</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={disabled}
              onClick={() => !disabled && onSelect(model.id)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D7CBF9] bg-[#F5F1FE] px-2.5 py-1 text-[12px] font-medium text-[#5B21B6] transition-colors hover:bg-[#EAE1FC] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#4F3991] dark:bg-[#281F44] dark:text-[#DDD6FE]"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>{disabled ? 'غیرفعال' : actionLabel}</span>
            </button>
          )}
        </td>
      )}
    </tr>
  );
}
