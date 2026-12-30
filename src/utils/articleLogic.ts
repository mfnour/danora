import type {
  AcademicLevelProfile,
  AcademicProfile,
  AccountType,
  ArticleComplianceResult,
  ArticleFormatProfile,
  ArticleTypeProfile,
  ChatSession,
  JournalProfile,
  ModelTierId,
  SkillFile,
  UsageLogEntry,
} from '../types';

export interface ComposeInstructionInput {
  journal?: JournalProfile;
  format?: ArticleFormatProfile;
  level?: AcademicLevelProfile;
  articleType?: ArticleTypeProfile;
  skills: SkillFile[];
  libraryName?: string;
  categoryName?: string;
  userAccountType?: AccountType;
  userProfile?: AcademicProfile;
}

export function composeSystemInstruction(input: ComposeInstructionInput): string {
  const sections: string[] = [
    'تو یک ویراستار و دستیار تخصصی نگارش، بازنویسی، توسعه و داوری مقالات علمی هستی.',
    'پاسخ‌ها را به‌صورت ساختاریافته با قالب‌بندی Markdown تمیز و دقیق ارائه بده. اگر کاربر متن فارسی می‌نویسد، فارسی معیار دانشگاهی با نیم‌فاصله درست بنویس؛ اگر متن انگلیسی است، انگلیسی آکادمیک دقیق بنویس.',
    'بدون مقدمه‌چینی اضافی و بدون توضیحات حاشیه‌ای مستقیماً به اصل درخواست بپرداز. هرگز داده عددی یا منبع علمی جعلی اختراع نکن؛ برای داده‌هایی که کاربر هنوز ارائه نکرده از جای‌نگهدار [مقدار] استفاده کن.',
  ];

  if (input.userAccountType === 'student') {
    const details = [
      input.userProfile?.academicLevel ? `مقطع: ${input.userProfile.academicLevel}` : '',
      input.userProfile?.major ? `رشته: ${input.userProfile.major}` : '',
      input.userProfile?.specialization ? `گرایش: ${input.userProfile.specialization}` : '',
      input.userProfile?.educationStatus ? `وضعیت: ${input.userProfile.educationStatus}` : '',
    ].filter(Boolean);
    sections.push(
      `مخاطب: دانشجو${details.length ? ` (${details.join(' | ')})` : ''}. لحن آموزشی، دقیق و ساختاریافته باشد و نکات کلیدی روش تحقیق و استانداردهای پایان‌نامه/مقاله دانشجویی را شفاف توضیح بده.`,
    );
  } else if (input.userAccountType === 'researcher') {
    const details = [
      input.userProfile?.academicLevel ? `مرتبه علمی: ${input.userProfile.academicLevel}` : '',
      input.userProfile?.major ? `حوزه: ${input.userProfile.major}` : '',
      input.userProfile?.specialization ? `تخصص: ${input.userProfile.specialization}` : '',
      input.userProfile?.university ? `وابستگی: ${input.userProfile.university}` : '',
    ].filter(Boolean);
    sections.push(
      `مخاطب: پژوهشگر / عضو هیئت علمی${details.length ? ` (${details.join(' | ')})` : ''}. پاسخ‌ها در سطح تخصصی مجلات معتبر (Q1/ISI) با دقت روش‌شناختی و آماری بالا و بدون توضیحات مقدماتی غیرضروری ارائه شوند.`,
    );
  }

  if (input.libraryName) {
    sections.push(
      `زمینه کتابخانه کاری: «${input.libraryName}»${input.categoryName ? ` / دسته: «${input.categoryName}»` : ''}.`,
    );
  }

  if (input.journal) {
    const j = input.journal;
    sections.push(
      [
        `## مجله هدف: ${j.name} (${j.publisher})`,
        `- حوزه: ${j.discipline}`,
        `- شیوه ارجاع‌دهی: ${j.citationStyle}`,
        `- محدودیت کل کلمات: حداکثر ${j.wordLimit} کلمه | محدودیت چکیده: حداکثر ${j.abstractWordLimit} کلمه`,
        `- ساختار بخش‌های الزامی: ${j.sections.join('، ')}`,
        j.constraints ? `- محدودیت‌ها و نکات کلیدی: ${j.constraints}` : '',
        j.template ? `- تمپلیت مرجع مجله:\n${j.template}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
    );
  }

  if (input.articleType) {
    sections.push(
      `## مدل / نوع مقاله: ${input.articleType.name}\n- هدف: ${input.articleType.purpose}\n- بخش‌های پیشنهادی: ${input.articleType.recommendedSections.join('، ')}`,
    );
  }

  if (input.format) {
    sections.push(
      `## فرمت مقاله‌نویسی: ${input.format.name}\n- توالی ساختار: ${input.format.structure}\n- توضیح: ${input.format.description}`,
    );
  }

  if (input.level) {
    sections.push(
      `## سطح علمی هدف: ${input.level.name}\n- لحن: ${input.level.toneGuideline}\n- معیار دقت: ${input.level.rigorNote}`,
    );
  }

  const activeSkills = input.skills.filter((s) => s.enabled && s.content.trim().length > 0);
  if (activeSkills.length > 0) {
    sections.push('## مهارت‌ها و دستورالعمل‌های فعال (.md)');
    for (const skill of activeSkills) {
      sections.push(`### ${skill.name} (${skill.filename})\n${skill.content.trim()}`);
    }
  }

  return sections.join('\n\n');
}

export function countWordsAndChars(text: string): { wordCount: number; charCount: number } {
  const stripped = text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[#*_>`~|]/g, ' ')
    .trim();
  if (!stripped) return { wordCount: 0, charCount: 0 };
  const words = stripped.split(/\s+/).filter((token) => /[\p{L}\p{N}]/u.test(token));
  return {
    wordCount: words.length,
    charCount: stripped.length,
  };
}

export function countWords(text: string): number {
  return countWordsAndChars(text).wordCount;
}

export function checkJournalCompliance(
  content: string,
  journal?: JournalProfile,
): ArticleComplianceResult {
  const { wordCount, charCount } = countWordsAndChars(content);
  const wordLimit = journal?.wordLimit ?? 0;
  const wordRatio = wordLimit > 0 ? Math.min(2, wordCount / wordLimit) : 0;
  const isOverWordLimit = wordLimit > 0 && wordCount > wordLimit;

  const lower = content.toLowerCase();
  const coveredSections: string[] = [];
  const missingSections: string[] = [];

  if (journal) {
    for (const sec of journal.sections) {
      const normalized = sec.replace(/ساختاریافته|پیشنهادی|و نتیجه‌گیری/g, '').trim().toLowerCase();
      const firstWord = normalized.split(/\s+/)[0] || sec.toLowerCase();
      if (lower.includes(sec.toLowerCase()) || (firstWord.length >= 3 && lower.includes(firstWord))) {
        coveredSections.push(sec);
      } else {
        missingSections.push(sec);
      }
    }
  }

  return {
    wordCount,
    charCount,
    wordLimit,
    wordRatio,
    isOverWordLimit,
    coveredSections,
    missingSections,
  };
}

export function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.ceil(text.length / 3.2));
}

export interface DailyBucket {
  dateKey: string;
  label: string;
  tokens: number;
  messages: number;
  quotaUnits: number;
}

export interface UsageSummary {
  todayTokens: number;
  todayMessages: number;
  todayQuotaUnits: number;
  totalTokens: number;
  byModel: Record<ModelTierId, { tokens: number; messages: number; quotaUnits: number }>;
  last7Days: DailyBucket[];
}

function toDateKey(isoOrDate: string | Date): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function computeUsageStats(
  logs: UsageLogEntry[],
  referenceDate: Date = new Date(),
): UsageSummary {
  const todayKey = toDateKey(referenceDate);

  const byModel: UsageSummary['byModel'] = {
    'gpt-6-3-astra': { tokens: 0, messages: 0, quotaUnits: 0 },
    'claude-opus-5-5': { tokens: 0, messages: 0, quotaUnits: 0 },
    'claude-fable-5-2': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gpt-6-2-sol': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-4-argon': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-4-carbon': { tokens: 0, messages: 0, quotaUnits: 0 },
    'grok-4.7': { tokens: 0, messages: 0, quotaUnits: 0 },
    'qwen3.8-flash': { tokens: 0, messages: 0, quotaUnits: 0 },
    'kimi-3': { tokens: 0, messages: 0, quotaUnits: 0 },
    'glm-5.4': { tokens: 0, messages: 0, quotaUnits: 0 },
    'deepseek-v4.1-flash': { tokens: 0, messages: 0, quotaUnits: 0 },
    'claude-sonnet-5-5': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gpt-6-1-terra': { tokens: 0, messages: 0, quotaUnits: 0 },
    'deepseek-v4-pro': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gpt-6-luna': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gapgpt-gemma-26b-a4b': { tokens: 0, messages: 0, quotaUnits: 0 },
    'claude-haiku-5-5': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-flash': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-3.8-flash': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-helium': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gemini-3.1-pro-preview': { tokens: 0, messages: 0, quotaUnits: 0 },
    'gpt-flash-nano': { tokens: 0, messages: 0, quotaUnits: 0 },
    'deepseek-v4-1-flash': { tokens: 0, messages: 0, quotaUnits: 0 },
  };

  let todayTokens = 0;
  let todayMessages = 0;
  let todayQuotaUnits = 0;
  let totalTokens = 0;

  const bucketMap = new Map<string, DailyBucket>();
  const last7Days: DailyBucket[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(referenceDate);
    d.setUTCHours(12, 0, 0, 0);
    d.setUTCDate(d.getUTCDate() - i);
    const key = toDateKey(d);
    const label = new Intl.DateTimeFormat('fa-IR', { weekday: 'long' }).format(d);
    const bucket: DailyBucket = { dateKey: key, label, tokens: 0, messages: 0, quotaUnits: 0 };
    bucketMap.set(key, bucket);
    last7Days.push(bucket);
  }

  for (const log of logs) {
    const tokens = (log.inputTokens || 0) + (log.outputTokens || 0);
    totalTokens += tokens;

    const bucket = bucketMap.get(toDateKey(log.timestamp));
    if (bucket) {
      bucket.tokens += tokens;
      bucket.messages += 1;
      bucket.quotaUnits += log.quotaUnits || 0;
    }

    if (toDateKey(log.timestamp) === todayKey) {
      todayTokens += tokens;
      todayMessages += 1;
      todayQuotaUnits += log.quotaUnits || 0;
    }

    const m = byModel[log.modelId];
    if (m) {
      m.tokens += tokens;
      m.messages += 1;
      m.quotaUnits += log.quotaUnits || 0;
    }
  }

  return {
    todayTokens,
    todayMessages,
    todayQuotaUnits,
    totalTokens,
    byModel,
    last7Days,
  };
}

export interface GroupedChatSection {
  label: string;
  items: ChatSession[];
}

export function groupChatsByDate(
  chats: ChatSession[],
  referenceDate: Date = new Date(),
): GroupedChatSection[] {
  const startOfToday = new Date(referenceDate);
  startOfToday.setHours(0, 0, 0, 0);
  const startOfYesterday = new Date(startOfToday.getTime() - 86400000);
  const startOfWeek = new Date(startOfToday.getTime() - 86400000 * 7);

  const today: ChatSession[] = [];
  const yesterday: ChatSession[] = [];
  const lastWeek: ChatSession[] = [];
  const older: ChatSession[] = [];

  const sorted = [...chats].sort(
    (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime(),
  );

  for (const chat of sorted) {
    const t = new Date(chat.updatedAt).getTime();
    if (t >= startOfToday.getTime()) today.push(chat);
    else if (t >= startOfYesterday.getTime()) yesterday.push(chat);
    else if (t >= startOfWeek.getTime()) lastWeek.push(chat);
    else older.push(chat);
  }

  const groups: GroupedChatSection[] = [];
  if (today.length) groups.push({ label: 'امروز', items: today });
  if (yesterday.length) groups.push({ label: 'دیروز', items: yesterday });
  if (lastWeek.length) groups.push({ label: 'هفته گذشته', items: lastWeek });
  if (older.length) groups.push({ label: 'قدیمی‌تر', items: older });
  return groups;
}

export function buildMarkdownTableFromRows(rows: unknown[][]): string {
  const nonEmpty = rows.filter(
    (r) => Array.isArray(r) && r.some((cell) => String(cell ?? '').trim() !== ''),
  );
  if (nonEmpty.length === 0) return '';
  const maxCols = Math.max(...nonEmpty.map((r) => r.length));
  const normalize = (row: unknown[]) =>
    Array.from({ length: maxCols }, (_, i) =>
      String(row[i] ?? '')
        .replace(/\|/g, '\\|')
        .replace(/\r?\n/g, ' ')
        .trim(),
    );
  const header = normalize(nonEmpty[0]);
  const sep = header.map(() => '---');
  return [
    `| ${header.join(' | ')} |`,
    `| ${sep.join(' | ')} |`,
    ...nonEmpty.slice(1).map((r) => `| ${normalize(r).join(' | ')} |`),
  ].join('\n');
}

export function sanitizeFilename(raw: string, fallback = 'article'): string {
  const cleaned = String(raw || '')
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, '')
    .replace(/\.\.+/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80);
  return cleaned || fallback;
}

export function buildUnifiedSkillsMarkdown(skills: SkillFile[]): string {
  const enabled = skills.filter((s) => s.enabled);
  const target = enabled.length > 0 ? enabled : skills;
  return [
    '# DANORA Research Studio — Agent Skills Pack',
    '',
    ...target.flatMap((s) => [
      `## ${s.name} (\`${s.filename}\`)`,
      s.summary ? `> ${s.summary}` : '',
      '',
      s.content.trim(),
      '',
      '---',
      '',
    ]),
  ]
    .filter((line) => line !== undefined)
    .join('\n')
    .trim();
}

export function formatPersianNumber(n: number): string {
  return new Intl.NumberFormat('fa-IR').format(Math.round(n));
}

export function createId(prefix = 'id'): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}
