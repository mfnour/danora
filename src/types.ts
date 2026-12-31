import type { EvaluationSettings } from './utils/evaluationConfig';
export type AccountType = 'student' | 'researcher';

export interface AcademicProfile {
  nationalIdMasked?: string;
  phone?: string;
  academicLevel: string;
  university: string;
  major: string;
  specialization: string;
  educationStatus: string;
  entryYear?: string;
  academicCode?: string; // student ID or ORCID/research code
}

export interface AuthUserSubscriptionSummary {
  planId: string;
  planName: string;
  badgeLabel: string;
  isFree: boolean;
  status: SubscriptionStatus;
  allowedPowerRank: 1 | 2 | 3 | 4 | 5;
  dailyTokenLimit: number;
  dailyRequestLimit: number;
  expiresAt?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  username?: string;
  email: string;
  role?: 'admin' | 'user';
  accountType?: AccountType;
  profile?: AcademicProfile;
  acceptedLegalAt?: string;
  acceptedLegalVersion?: string;
  disabled?: boolean;
  createdAt: string;
  subscriptionSummary?: AuthUserSubscriptionSummary;
}

export type AppView =
  | 'dashboard'
  | 'chat'
  | 'libraries'
  | 'journals'
  | 'skills'
  | 'citations'
  | 'usage'
  | 'subscriptions'
  | 'research-engines'
  | 'models-list';

export type PowerTier = 'کم' | 'سبک' | 'متوسط' | 'خوب' | 'عالی';

export type ModelTierId =
  | 'gpt-6-3-astra'
  | 'claude-opus-5-5'
  | 'claude-fable-5-2'
  | 'gpt-6-2-sol'
  | 'gemini-4-argon'
  | 'gemini-4-carbon'
  | 'grok-4.7'
  | 'qwen3.8-flash'
  | 'kimi-3'
  | 'glm-5.4'
  | 'deepseek-v4.1-flash'
  | 'claude-sonnet-5-5'
  | 'gpt-6-1-terra'
  | 'deepseek-v4-pro'
  | 'gpt-6-luna'
  | 'gapgpt-gemma-26b-a4b'
  | 'claude-haiku-5-5'
  | 'gemini-flash'
  | 'gemini-3.8-flash'
  | 'gemini-helium'
  | 'gemini-3.1-pro-preview'
  | 'gpt-flash-nano'
  | 'deepseek-v4-1-flash';

export type ThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface AIModelConfig {
  id: ModelTierId;
  apiModel: 'gpt-6-luna' | 'gapgpt-gemma-26b-a4b' | 'gapgpt/deepseek-v4.1-flash' | 'gpt-6.1-terra' | 'gpt-6.2-sol' | 'gpt-6.3-astra' | 'claude-haiku-5-5' | 'claude-sonnet-5-6' | 'claude-opus-5-6' | 'claude-fable-5-2' | 'gemini-3.5-flash-lite' | 'gemini-3.8-flash' | 'gemini-helium' | 'gemini-3.1-pro-preview' | 'gemini-4-argon' | 'gemini-4-carbon' | 'grok-4.7' | 'deepseek-v4.1-flash' | 'deepseek-v4-pro' | 'qwen3.8-flash' | 'kimi-3' | 'glm-5.4';
  name: string;
  coreUseCase: string;
  intelligenceLevel: string;
  levelScore: number;
  powerTier: PowerTier;
  powerRank: 1 | 2 | 3 | 4 | 5;
  tierLabel: string;
  description: string;
  thinkingLevel: ThinkingLevel;
  quotaMultiplier: number;
}

export interface JournalProfile {
  id: string;
  name: string;
  publisher: string;
  discipline: string;
  citationStyle: string;
  wordLimit: number;
  abstractWordLimit: number;
  sections: string[];
  constraints: string;
  template: string;
  isDefault?: boolean;
}

export interface ArticleFormatProfile {
  id: string;
  name: string;
  structure: string;
  description: string;
}

export interface AcademicLevelProfile {
  id: string;
  name: string;
  toneGuideline: string;
  rigorNote: string;
}

export interface ArticleTypeProfile {
  id: string;
  name: string;
  purpose: string;
  recommendedSections: string[];
}

export interface SkillFile {
  id: string;
  name: string;
  filename: string;
  summary: string;
  content: string;
  enabled: boolean;
  updatedAt: string;
}

export interface LibraryCategory {
  id: string;
  name: string;
  description?: string;
}

export type LibraryKind =
  | 'paper'
  | 'thesis'
  | 'review'
  | 'grant'
  | 'teaching'
  | 'general';

export type LibraryAccent =
  | 'violet'
  | 'indigo'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'teal';

export interface Library {
  id: string;
  name: string;
  description: string;
  kind?: LibraryKind;
  colorAccent?: LibraryAccent;
  pinned?: boolean;
  tags?: string[];
  defaultJournalId?: string;
  defaultFormatId?: string;
  defaultLevelId?: string;
  categories: LibraryCategory[];
  createdAt: string;
  updatedAt?: string;
}

export interface ChatAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  kind: 'image' | 'pdf' | 'document' | 'spreadsheet' | 'note';
  data?: string; // base64 without data: prefix (images & PDFs)
  extractedText?: string; // parsed Word/Excel/note text
  previewUrl?: string; // object/data URL for image thumbnails (in-memory only)
}

export interface ChatMessage {
  articleDraft?: { title: string; content: string };
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  modelId?: ModelTierId;
  attachments?: ChatAttachment[];
  error?: boolean;
}

export interface ArticleSnapshot {
  id: string;
  label: string;
  content: string;
  wordCount: number;
  createdAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  libraryId?: string;
  categoryId?: string;
  journalId?: string;
  formatId?: string;
  levelId?: string;
  articleTypeId?: string;
  modelId: ModelTierId;
  autoModel?: boolean;
  messages: ChatMessage[];
  snapshots?: ArticleSnapshot[];
  createdAt: string;
  updatedAt: string;
}

export interface UsageLogEntry {
  id: string;
  timestamp: string; // ISO
  chatId: string;
  chatTitle: string;
  modelId: ModelTierId;
  inputTokens: number;
  outputTokens: number;
  quotaUnits: number;
  customerCostToman?: number;
  customerTaxToman?: number;
  accounting?: 'reported' | 'unreported' | 'reserved';
  status?: 'completed' | 'reserved' | 'aborted' | 'error';
}

export interface UsageSettings {
  dailyTokenLimit: number;
  dailyMessageLimit: number;
}

export interface ServerUsageSummary {
  subscriptionSummary?: AuthUserSubscriptionSummary;
  aiBudget?: { configured: boolean; budgetToman?: number; spentOrReservedToman?: number; remainingToman?: number; windowDays?: number; unreportedCount?: number };
  adminTokenLimit: number;
  adminRequestLimit: number;
  todayTokens: number;
  todayRequests: number;
  remainingTokens: number;
  remainingRequests: number;
  resetUtc: string;
  logs: UsageLogEntry[];
  last7Days: Array<{
    dateKey: string;
    label: string;
    tokens: number;
    messages: number;
  }>;
  byModel: Record<string, { tokens: number; messages: number }>;
}

export type SubscriptionCycle = 'monthly' | 'quarterly' | 'yearly';
export type SubscriptionStatus = 'active' | 'expired' | 'cancelled' | 'trial';
export type PurchaseStatus = 'paid' | 'pending' | 'failed' | 'refunded';
export type AlertSeverity = 'info' | 'warning' | 'critical' | 'promo';
export type AlertTarget = 'all' | 'student' | 'researcher' | 'specific';

export interface SubscriptionPlan {
  id: string;
  name: string;
  badgeLabel?: string;
  tierCode?: 'free' | 'standard' | 'pro' | 'elite' | 'team';
  targetAudience: 'student' | 'researcher' | 'institution';
  description: string;
  priceToman: number;
  billingCycle: SubscriptionCycle;
  dailyTokenLimit: number;
  dailyRequestLimit: number;
  allowedPowerRank: 1 | 2 | 3 | 4 | 5;
  maxLibraries?: number;
  maxActiveSkills?: number;
  maxSnapshotsPerChat?: number;
  recommended?: boolean;
  features: string[];
  active: boolean;
  createdAt: string;
}

export interface UserSubscriptionRecord {
  userId: string;
  planId: string;
  planName: string;
  status: SubscriptionStatus;
  startedAt: string;
  expiresAt: string;
  autoRenew: boolean;
  note?: string;
}

export interface PurchaseRecord {
  id: string;
  userId: string;
  userName: string;
  userIdentifier: string;
  planId: string;
  planName: string;
  amountToman: number;
  gatewayId: string;
  gatewayName: string;
  trackingCode: string;
  status: PurchaseStatus;
  createdAt: string;
  note?: string;
}

export interface ChatApiProviderConfig {
  id: 'gapgpt';
  name: string;
  label: string;
  baseUrl: string;
  enabled: boolean;
  isDefault: boolean;
  priority: number;
  notes: string;
  hasSecret: boolean;
  secretMasked: string;
  secretSource: 'env' | 'vault' | 'none';
  updatedAt: string;
}

export interface PaymentGatewayConfig {
  id: 'zarinpal' | 'zibal' | 'idpay' | 'payping' | 'stripe';
  name: string;
  enabled: boolean;
  sandbox: boolean;
  callbackPath: string;
  commissionPct: number;
  minAmountToman: number;
  notes: string;
  hasMerchantSecret: boolean;
  merchantMasked: string;
  hasWebhookSecret: boolean;
  webhookMasked: string;
  secretSource: 'env' | 'vault' | 'none';
  updatedAt: string;
}

export interface UserAlertRule {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  target: AlertTarget;
  targetUserId?: string;
  dismissible: boolean;
  active: boolean;
  actionLabel?: string;
  actionUrl?: string;
  createdAt: string;
  expiresAt?: string;
}

export interface ActiveUserAlert {
  id: string;
  title: string;
  message: string;
  severity: AlertSeverity;
  dismissible: boolean;
  actionLabel?: string;
  actionUrl?: string;
  isAutoQuotaWarning?: boolean;
}

export interface PlatformControlSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  requireLegalAcceptance: boolean;
  defaultAccountQuotaTokens: number;
  defaultAccountQuotaRequests: number;
  quotaWarningThresholdPct: number;
  autoAlertQuotaWarning: boolean;
  vatPercentage: number;
  invoicePrefix: string;
  disabledModels: ModelTierId[];
  modelMultipliers: Record<string, number>;
}

export interface PublicPlatformConfig {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowRegistration: boolean;
  disabledModels: ModelTierId[];
  modelMultipliers: Record<string, number>;
  quotaWarningThresholdPct: number;
  plans: SubscriptionPlan[];
}

export interface AdminUserRow {
  id: string;
  name: string;
  username?: string;
  email: string;
  role: 'admin' | 'user';
  accountType?: AccountType;
  profile?: AcademicProfile;
  acceptedLegalAt?: string;
  disabled: boolean;
  createdAt: string;
  isEnvAdmin?: boolean;
  todayTokens: number;
  todayRequests: number;
  last7DaysTokens: number;
  allTimeTokens: number;
  allTimeInputTokens: number;
  allTimeOutputTokens: number;
  allTimeRequests: number;
  allTimeQuotaUnits: number;
  lastUsedAt?: string | null;
  favoriteModelId?: string | null;
  customTokenLimit: number | null;
  customRequestLimit: number | null;
  effectiveTokenLimit: number;
  effectiveRequestLimit: number;
  subscription?: UserSubscriptionRecord | null;
  totalPaidToman: number;
  pendingAmountToman: number;
  refundedAmountToman: number;
  paidPurchasesCount: number;
  totalPurchasesCount: number;
  lastPurchaseAt?: string | null;
  lastGatewayName?: string | null;
  workspaceChatsCount: number;
  workspaceLibrariesCount: number;
  activeSessionsCount: number;
}

export interface GatewayFinancialBreakdown {
  gatewayId: PaymentGatewayConfig['id'];
  gatewayName: string;
  enabled: boolean;
  sandbox: boolean;
  commissionPct: number;
  paidCount: number;
  paidToman: number;
  pendingCount: number;
  pendingToman: number;
  failedCount: number;
  refundedCount: number;
  refundedToman: number;
  estimatedFeeToman: number;
}

export interface PlanFinancialBreakdown {
  planId: string;
  planName: string;
  priceToman: number;
  activeSubscribers: number;
  paidPurchaseCount: number;
  revenueToman: number;
}

export interface AdminUserDossier {
  user: AdminUserRow;
  activePlan: SubscriptionPlan | null;
  last7Days: Array<{
    dateKey: string;
    label: string;
    tokens: number;
    messages: number;
  }>;
  byModel: Record<string, { tokens: number; messages: number }>;
  recentLogs: UsageLogEntry[];
  purchases: PurchaseRecord[];
}

export interface AdminGlobalUsageLog extends UsageLogEntry {
  userId: string;
  userName: string;
  userIdentifier: string;
}

export interface AdminOverview {
  globalTokenLimit: number;
  globalRequestLimit: number;
  totalUsers: number;
  studentUsers: number;
  researcherUsers: number;
  disabledUsers: number;
  activeTodayUsers: number;
  totalTodayTokens: number;
  totalTodayRequests: number;
  last7DaysTotalTokens: number;
  last7DaysTotalRequests: number;
  allTimeTotalTokens: number;
  allTimeInputTokens: number;
  allTimeOutputTokens: number;
  allTimeQuotaUnits: number;
  allTimeTotalRequests: number;
  activeSubscriptionsCount: number;
  paidRevenueToman: number;
  estimatedVatToman: number;
  estimatedGatewayFeesToman: number;
  netRevenueToman: number;
  pendingAmountToman: number;
  refundedAmountToman: number;
  paidPurchasesCount: number;
  pendingPurchasesCount: number;
  failedPurchasesCount: number;
  refundedPurchasesCount: number;
  arpuToman: number;
  gatewayBreakdown: GatewayFinancialBreakdown[];
  planBreakdown: PlanFinancialBreakdown[];
  users: AdminUserRow[];
  plans: SubscriptionPlan[];
  subscriptions: UserSubscriptionRecord[];
  purchases: PurchaseRecord[];
  aiProviders: ChatApiProviderConfig[];
  paymentGateways: PaymentGatewayConfig[];
  alerts: UserAlertRule[];
  platform: PlatformControlSettings;
  globalRecentLogs: AdminGlobalUsageLog[];
  globalLast7Days: Array<{
    dateKey: string;
    label: string;
    tokens: number;
    messages: number;
  }>;
  globalByModel: Record<string, { tokens: number; messages: number }>;
}

export interface PublicPaymentGatewayOption {
  id: PaymentGatewayConfig['id'];
  name: string;
  sandbox: boolean;
  minAmountToman: number;
}

export interface UserServiceDesk {
  subscription: UserSubscriptionRecord | null;
  activePlan: SubscriptionPlan | null;
  availablePlans: SubscriptionPlan[];
  enabledGateways: PublicPaymentGatewayOption[];
  vatPercentage: number;
  invoicePrefix: string;
  usage: {
    warningThresholdPct: number;
    todayTokens: number;
    todayRequests: number;
    tokenLimit: number;
    requestLimit: number;
    remainingTokens: number;
    remainingRequests: number;
    customTokenLimit: number | null;
    customRequestLimit: number | null;
    resetUtc: string;
    last7DaysTokens: number;
    last7DaysRequests: number;
    allTimeTokens: number;
    allTimeInputTokens: number;
    allTimeOutputTokens: number;
    allTimeRequests: number;
    allTimeQuotaUnits: number;
    lastUsedAt: string | null;
    favoriteModelId: string | null;
    last7Days: Array<{
      dateKey: string;
      label: string;
      tokens: number;
      messages: number;
    }>;
    byModel: Record<string, { tokens: number; messages: number }>;
    recentLogs: UsageLogEntry[];
  };
  financial: {
    totalPaidToman: number;
    pendingAmountToman: number;
    refundedAmountToman: number;
    paidPurchasesCount: number;
    totalPurchasesCount: number;
    lastPurchaseAt: string | null;
    lastGatewayName: string | null;
    purchases: PurchaseRecord[];
  };
  operational: {
    activeSessionsCount: number;
    workspaceChatsCount: number;
    workspaceLibrariesCount: number;
  };
}

export interface CrossRefResult {
  raw: string;
  status: 'verified' | 'candidate' | 'not_found' | 'error';
  doi?: string;
  title?: string;
  authors?: string[];
  year?: number;
  journal?: string;
  volume?: string;
  issue?: string;
  pages?: string;
  url?: string;
  message?: string;
}

export interface ArticleComplianceResult {
  wordCount: number;
  charCount: number;
  wordLimit: number;
  wordRatio: number;
  isOverWordLimit: boolean;
  coveredSections: string[];
  missingSections: string[];
}

export interface StoredAppState {
  evaluationSettings: EvaluationSettings;
  chats: ChatSession[];
  activeChatId: string | null;
  libraries: Library[];
  journals: JournalProfile[];
  formats: ArticleFormatProfile[];
  levels: AcademicLevelProfile[];
  articleTypes: ArticleTypeProfile[];
  skills: SkillFile[];
  usageLogs: UsageLogEntry[];
  usageSettings: UsageSettings;
  theme: 'light' | 'dark';
}
