import type {
  AlarmSettings,
  BaseBlock,
  CategoryKey,
  CommuteIdea,
  Language,
  ResolvedBlock,
  TimetableStore,
} from '../types/timetable';
import { getLocalizedBlockText } from '../i18n/translations';

export const STORAGE_KEY = 'takt_4month_timetable_v2';
export const LEGACY_STORAGE_KEY = 'takt_4month_timetable_v1';
export const THEME_KEY = 'takt_theme_v3';

export const START_DATE_STR = '2026-11-29';
export const END_DATE_STR = '2027-03-31';

export interface CategoryMeta {
  defaultLabel: string;
  shortLabel: string;
  dotColor: string;
  barColor: string;
  textColor: string;
  softBg: string;
  cardBg: string;
  cardBorder: string;
  weekCellBg: string;
}

export const DEFAULT_CATEGORY_NAMES: Record<CategoryKey, string> = {
  german: 'German Mastery',
  sport: 'Athletic Training',
  commute: 'Commute Immersion',
  course: 'Language Course',
  finance: 'Finance & Field',
  leisure: 'Reading & Cinema',
  break: 'Meals & Recovery',
};

// Soft Pastel Subject Palette inspired by modern crisp Royal-Blue academic timetables
export const CATEGORIES: Record<CategoryKey, CategoryMeta> = {
  german: {
    defaultLabel: 'German Mastery',
    shortLabel: 'German',
    dotColor: 'bg-[#5B50E6] dark:bg-[#8E87FF]',
    barColor: 'bg-[#5B50E6] dark:bg-[#8E87FF]',
    textColor: 'text-[#4338B8] dark:text-[#BDB8FF]',
    softBg: 'bg-[#E9E6FD] dark:bg-[#23214A]',
    cardBg: 'bg-[#F1EFFD] dark:bg-[#191B36]',
    cardBorder: 'border-[#DDD8FA] dark:border-[#313366]',
    weekCellBg: 'bg-[#E8E4FC] hover:bg-[#DDD7FB] text-[#352B94] dark:bg-[#23224A] dark:hover:bg-[#2E2D5E] dark:text-[#CBC6FF]',
  },
  sport: {
    defaultLabel: 'Athletic Training',
    shortLabel: 'Sport',
    dotColor: 'bg-[#12997A] dark:bg-[#3FD6B0]',
    barColor: 'bg-[#12997A] dark:bg-[#3FD6B0]',
    textColor: 'text-[#0B735C] dark:text-[#6EE7C8]',
    softBg: 'bg-[#D7F5EC] dark:bg-[#112F2C]',
    cardBg: 'bg-[#E5F9F2] dark:bg-[#112626]',
    cardBorder: 'border-[#C1EEDF] dark:border-[#1E4743]',
    weekCellBg: 'bg-[#D5F4EA] hover:bg-[#C2EEDF] text-[#0A5E4B] dark:bg-[#13322F] dark:hover:bg-[#1B423E] dark:text-[#7CEAD0]',
  },
  commute: {
    defaultLabel: 'Commute Immersion',
    shortLabel: 'Commute',
    dotColor: 'bg-[#E07A22] dark:bg-[#F7AA54]',
    barColor: 'bg-[#E07A22] dark:bg-[#F7AA54]',
    textColor: 'text-[#A8530E] dark:text-[#FBC483]',
    softBg: 'bg-[#FDEBD6] dark:bg-[#332316]',
    cardBg: 'bg-[#FEF3E6] dark:bg-[#261D15]',
    cardBorder: 'border-[#FAD9B4] dark:border-[#4B3420]',
    weekCellBg: 'bg-[#FDE9D2] hover:bg-[#FBDCBA] text-[#8F4408] dark:bg-[#362516] dark:hover:bg-[#47311D] dark:text-[#FCCB90]',
  },
  course: {
    defaultLabel: 'Language Course',
    shortLabel: 'Course',
    dotColor: 'bg-[#0B6EFD] dark:bg-[#58A6FF]',
    barColor: 'bg-[#0B6EFD] dark:bg-[#58A6FF]',
    textColor: 'text-[#0953C2] dark:text-[#8BC4FF]',
    softBg: 'bg-[#DCEEFF] dark:bg-[#122745]',
    cardBg: 'bg-[#E8F3FF] dark:bg-[#122038]',
    cardBorder: 'border-[#C5E0FF] dark:border-[#1F3A64]',
    weekCellBg: 'bg-[#D9ECFF] hover:bg-[#C4E1FF] text-[#0849A8] dark:bg-[#14294A] dark:hover:bg-[#1C3763] dark:text-[#96CAFF]',
  },
  finance: {
    defaultLabel: 'Finance & Field',
    shortLabel: 'Finance',
    dotColor: 'bg-[#25963F] dark:bg-[#58D673]',
    barColor: 'bg-[#25963F] dark:bg-[#58D673]',
    textColor: 'text-[#1B7330] dark:text-[#86E69B]',
    softBg: 'bg-[#DEF5DF] dark:bg-[#132E1D]',
    cardBg: 'bg-[#EAF9EA] dark:bg-[#12261B]',
    cardBorder: 'border-[#C4EBC5] dark:border-[#20452E]',
    weekCellBg: 'bg-[#DCF4DD] hover:bg-[#C9ECCB] text-[#165E26] dark:bg-[#163322] dark:hover:bg-[#1F452E] dark:text-[#92EBA5]',
  },
  leisure: {
    defaultLabel: 'Reading & Cinema',
    shortLabel: 'Leisure',
    dotColor: 'bg-[#D6427B] dark:bg-[#F282AC]',
    barColor: 'bg-[#D6427B] dark:bg-[#F282AC]',
    textColor: 'text-[#A32959] dark:text-[#F8A5C4]',
    softBg: 'bg-[#FCE3ED] dark:bg-[#331928]',
    cardBg: 'bg-[#FDF0F5] dark:bg-[#261622]',
    cardBorder: 'border-[#F8CEE0] dark:border-[#4A253B]',
    weekCellBg: 'bg-[#FBE1EC] hover:bg-[#F8CFE0] text-[#8E214C] dark:bg-[#361A2B] dark:hover:bg-[#472339] dark:text-[#FAB0CB]',
  },
  break: {
    defaultLabel: 'Meals & Recovery',
    shortLabel: 'Breaks',
    dotColor: 'bg-[#64748B] dark:bg-[#94A3B8]',
    barColor: 'bg-[#64748B] dark:bg-[#94A3B8]',
    textColor: 'text-[#475569] dark:text-[#CBD5E1]',
    softBg: 'bg-[#EDF2F7] dark:bg-[#1C2538]',
    cardBg: 'bg-[#F5F8FC] dark:bg-[#161F31]',
    cardBorder: 'border-[#DCE5F0] dark:border-[#29354D]',
    weekCellBg: 'bg-[#ECF1F8] hover:bg-[#DFE7F2] text-[#475569] dark:bg-[#1D273B] dark:hover:bg-[#26334D] dark:text-[#CBD5E1]',
  },
};

export const COMMUTE_LIBRARY: CommuteIdea[] = [
  {
    id: 'c-sun',
    title: 'Weekly Grammar & Vocab Voice Recap',
    format: 'Active Recall',
    desc: 'Listen back to your own voice memos summarizing tricky structures from the past week.',
    durationHint: '75 min',
  },
  {
    id: 'c-mon',
    title: 'Easy German & Slow German Podcast',
    format: 'Podcast',
    desc: 'Listen to 2 episodes and silently shadow natural everyday German rhythm and idioms.',
    durationHint: '60–75 min',
  },
  {
    id: 'c-tue',
    title: 'German Audiobook + Shadowing',
    format: 'Reading',
    desc: 'Follow a graded German novel or audiobook chapter while noting 8 new expressions.',
    durationHint: '75 min',
  },
  {
    id: 'c-wed',
    title: 'Deutsche Welle & Tagesschau Briefing',
    format: 'Audio & News',
    desc: 'Catch up on Langsam Gesprochene Nachrichten to build formal academic and news vocabulary.',
    durationHint: '45–75 min',
  },
  {
    id: 'c-thu',
    title: 'Anki Spaced-Repetition & Audio Deck',
    format: 'Active Recall',
    desc: 'Clear your morning Anki cards and drill tricky noun genders, verbs, and prepositions.',
    durationHint: '60 min',
  },
  {
    id: 'c-fri',
    title: 'Downloaded German Film or ARTE Doc',
    format: 'Film & Series',
    desc: 'Watch one offline episode of Dark, Babylon Berlin, or an ARTE documentary with German subtitles.',
    durationHint: '50–75 min',
  },
  {
    id: 'c-sat',
    title: 'German Short Stories & Lyric Breakdown',
    format: 'Reading',
    desc: 'Read a German Kurzgeschichte on your phone or e-reader, then relax with German music.',
    durationHint: '75 min',
  },
  {
    id: 'c-fin',
    title: 'Finanzfluss / German Finance Podcast',
    format: 'Podcast',
    desc: 'Bridge your two priorities: German listening immersion combined with markets and finance vocabulary.',
    durationHint: '60 min',
  },
  {
    id: 'c-exam',
    title: 'Goethe / telc Hören Exam Audio Drill',
    format: 'Audio & News',
    desc: 'Run through a timed exam listening section on headphones to sharpen speed and detail capture.',
    durationHint: '45–60 min',
  },
  {
    id: 'c-speak',
    title: 'Silent Sprechen Rehearsal',
    format: 'Active Recall',
    desc: 'Structure a 3-minute German presentation in your head using Redemittel (linking phrases).',
    durationHint: '45 min',
  },
];

export const DEFAULT_SCHEDULE_0700: BaseBlock[] = [
  { id: 'b01', start: '07:00', end: '07:30', title: 'Morning Sport', desc: 'Wake up, mobility warm-up, and morning workout', category: 'sport' },
  { id: 'b02', start: '07:30', end: '08:30', title: 'German Vocabulary', desc: 'Active vocabulary acquisition, flashcards, and spaced repetition', category: 'german' },
  { id: 'b03', start: '08:30', end: '08:45', title: 'Breakfast & Reset', desc: 'Quick breakfast, coffee or tea, and short mental reset', category: 'break' },
  { id: 'b04', start: '08:45', end: '09:45', title: 'German Grammar', desc: 'Focused grammar structures, declensions, and written drills', category: 'german' },
  { id: 'b05', start: '09:45', end: '11:00', title: 'Commute to School', desc: 'Use transit time for German podcast, film, or reading', category: 'commute', isCommute: true },
  { id: 'b06', start: '11:00', end: '13:00', title: 'German Language Course', desc: 'Active class participation, questions, and structured notes', category: 'course' },
  { id: 'b07', start: '13:00', end: '14:00', title: 'Lunch & Recharge', desc: 'Full lunch break and screen-free recovery', category: 'break' },
  { id: 'b08', start: '14:00', end: '15:00', title: 'German Writing (Schreiben)', desc: 'Essays, formal correspondence, and structured arguments', category: 'german' },
  { id: 'b09', start: '15:00', end: '16:00', title: 'Model Tests (Modelltests)', desc: 'Timed exam papers: Lesen, Hören, and Sprachbausteine', category: 'german' },
  { id: 'b10', start: '16:00', end: '16:30', title: 'German Speaking (Sprechen)', desc: 'Out-loud monologue practice, pronunciation, and exam prompts', category: 'german' },
  { id: 'b11', start: '16:30', end: '18:30', title: 'Afternoon Sport', desc: 'Main training session, running, or gym workout', category: 'sport' },
  { id: 'b12', start: '18:30', end: '19:00', title: 'Personal Reading', desc: 'Unwind with your current book outside exam prep', category: 'leisure' },
  { id: 'b13', start: '19:00', end: '19:30', title: 'Finance Study', desc: 'Dedicated study in finance, accounting, and market fundamentals', category: 'finance' },
  { id: 'b14', start: '19:30', end: '20:00', title: 'Dinner & Rest', desc: 'Evening meal and quiet transition into night study', category: 'break' },
  { id: 'b15', start: '20:00', end: '21:30', title: 'German Reading (Lesen)', desc: 'Deep German reading: longform articles, books, and text analysis', category: 'german' },
  { id: 'b16', start: '21:30', end: '23:00', title: 'German Cinema & Wind-Down', desc: 'German film or series with German subtitles before sleep', category: 'leisure' },
];

export const DEFAULT_BLOCK_MAP: Record<string, BaseBlock> = Object.fromEntries(
  DEFAULT_SCHEDULE_0700.map((b) => [b.id, b])
);

export const SCHEDULE_0730_OVERRIDES: Record<string, { start: string; end: string }> = {
  b01: { start: '07:30', end: '08:00' },
  b02: { start: '08:00', end: '08:45' },
  b03: { start: '08:45', end: '09:00' },
  b04: { start: '09:00', end: '09:45' },
};

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  masterEnabled: true,
  startAlarmsEnabled: true,
  endAlarmsEnabled: true,
  preWarningMinutes: 0,
  soundProfile: 'marimba',
  vibrateEnabled: true,
  keepAwakeEnabled: false,
  mutedBlockIds: {},
};

export const DEFAULT_STORE: TimetableStore = {
  planTitle: 'German Mastery & Finance',
  planSubtitle: 'Four-month daily study architecture',
  startDate: START_DATE_STR,
  endDate: END_DATE_STR,
  categoryNames: { ...DEFAULT_CATEGORY_NAMES },
  blocks: DEFAULT_SCHEDULE_0700.map((b) => ({ ...b })),
  customCommuteIdeas: [],
  days: {},
  history: {},
  wakePreset: '07:00',
  alarms: { ...DEFAULT_ALARM_SETTINGS, mutedBlockIds: {} },
};

// =========================================================================
// DATE & TIME HELPERS
// =========================================================================

export function parseDateStr(str: string): Date {
  const [y, m, d] = str.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function formatDateStr(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayStr(): string {
  return formatDateStr(new Date());
}

export function buildDateRange(startStr: string, endStr: string): string[] {
  const out: string[] = [];
  const start = parseDateStr(startStr);
  const end = parseDateStr(endStr);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || start > end) {
    return buildDateRange(START_DATE_STR, END_DATE_STR);
  }
  const cursor = new Date(start);
  let guard = 0;
  while (cursor <= end && guard < 366) {
    out.push(formatDateStr(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }
  return out.length > 0 ? out : [START_DATE_STR];
}

export function formatNiceDate(dateStr: string, lang: Language = 'en'): string {
  const dt = parseDateStr(dateStr);
  return dt.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string, lang: Language = 'en'): string {
  const dt = parseDateStr(dateStr);
  return dt.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    day: 'numeric',
    month: 'short',
  });
}

export function formatShortWeekday(dateStr: string, lang: Language = 'en'): string {
  return parseDateStr(dateStr).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    weekday: 'short',
  });
}

export function formatMonthYear(date: Date, lang: Language = 'en'): string {
  return date.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function getDurationMinutes(start: string, end: string): number {
  let diff = timeToMinutes(end) - timeToMinutes(start);
  if (diff <= 0) diff = 30;
  return diff;
}

export function formatDuration(mins: number, lang: Language = 'en'): string {
  if (mins < 60) return lang === 'de' ? `${mins} Min.` : `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (lang === 'de') {
    return m === 0 ? `${h} Std.` : `${h} Std. ${m}m`;
  }
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

export function getAllCommuteIdeas(store: TimetableStore): CommuteIdea[] {
  return [...COMMUTE_LIBRARY, ...(store.customCommuteIdeas || [])];
}

export function resolveBlocksForDay(
  store: TimetableStore,
  dateStr: string,
  lang: Language = 'en'
): ResolvedBlock[] {
  const dayRec = store.days[dateStr];
  const hiddenSet = new Set(dayRec?.hiddenBlockIds || []);
  const weekday = parseDateStr(dateStr).getDay();
  const commutePool = getAllCommuteIdeas(store);

  const masterResolved: ResolvedBlock[] = (store.blocks || DEFAULT_SCHEDULE_0700)
    .filter((base) => !hiddenSet.has(base.id))
    .map((base) => {
      const presetOverride =
        store.wakePreset === '07:30' ? SCHEDULE_0730_OVERRIDES[base.id] : undefined;
      const dayCustom = dayRec?.custom?.[base.id];

      const start = dayCustom?.start || presetOverride?.start || base.start;
      const end = dayCustom?.end || presetOverride?.end || base.end;
      const rawTitle = dayCustom?.title || base.title;
      const rawDesc = dayCustom?.desc ?? base.desc;
      const defBlock = DEFAULT_BLOCK_MAP[base.id];
      const localized = getLocalizedBlockText(
        base.id,
        rawTitle,
        rawDesc,
        defBlock?.title,
        defBlock?.desc,
        lang
      );

      const category = dayCustom?.category || base.category;
      const note = dayCustom?.note || '';
      const isDone = Boolean(dayRec?.completed?.[base.id]);
      const isCustomized = Boolean(
        dayCustom?.title || dayCustom?.start || dayCustom?.end || dayCustom?.desc || dayCustom?.category
      );
      const alarmMuted = Boolean(store.alarms.mutedBlockIds[base.id]);

      let commuteSuggestion: CommuteIdea | null = null;
      if (base.isCommute || category === 'commute') {
        if (dayRec?.commuteIdeaId) {
          commuteSuggestion =
            commutePool.find((c) => c.id === dayRec.commuteIdeaId) ||
            commutePool[weekday % commutePool.length];
        } else {
          commuteSuggestion = commutePool[weekday % commutePool.length];
        }
      }

      return {
        ...base,
        start,
        end,
        title: localized.title,
        desc: localized.desc,
        category,
        note,
        isDone,
        isCustomized,
        isDayOnly: false,
        durationMins: getDurationMinutes(start, end),
        commuteSuggestion,
        alarmMuted,
      };
    });

  const extraResolved: ResolvedBlock[] = (dayRec?.extraBlocks || []).map((extra) => {
    const dayCustom = dayRec?.custom?.[extra.id];
    const start = dayCustom?.start || extra.start;
    const end = dayCustom?.end || extra.end;
    const title = dayCustom?.title || extra.title;
    const desc = dayCustom?.desc ?? extra.desc;
    const category = dayCustom?.category || extra.category;
    const note = dayCustom?.note || '';
    const isDone = Boolean(dayRec?.completed?.[extra.id]);
    const alarmMuted = Boolean(store.alarms.mutedBlockIds[extra.id]);

    return {
      ...extra,
      start,
      end,
      title,
      desc,
      category,
      note,
      isDone,
      isCustomized: true,
      isDayOnly: true,
      durationMins: getDurationMinutes(start, end),
      commuteSuggestion: null,
      alarmMuted,
    };
  });

  return [...masterResolved, ...extraResolved].sort(
    (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
  );
}

export function buildIcsCalendarFile(
  store: TimetableStore,
  lang: Language = 'en',
  onlyBlockId?: string
): string {
  const allBlocks = resolveBlocksForDay(store, store.startDate, lang);
  const blocks = onlyBlockId
    ? allBlocks.filter((b) => b.id === onlyBlockId)
    : allBlocks.filter((b) => !b.alarmMuted);

  const dtStartCompact = store.startDate.replace(/-/g, '');
  const dtUntilCompact = store.endDate.replace(/-/g, '') + 'T235959';
  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
  const isDe = lang === 'de';

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Takt Timetable//4-Month Study Plan//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${store.planTitle}`,
  ];

  blocks.forEach((b, idx) => {
    const [sh, sm] = b.start.split(':');
    const [eh, em] = b.end.split(':');
    const nextBlock = allBlocks[idx + 1];

    // 1. Primary Task Block Event with exact Task-Start VALARM (TRIGGER:PT0M)
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:takt-start-${b.id}-${dtStartCompact}@takt.app`);
    lines.push(`DTSTAMP:${nowStamp}`);
    lines.push(`DTSTART:${dtStartCompact}T${sh}${sm}00`);
    lines.push(`DTEND:${dtStartCompact}T${eh}${em}00`);
    lines.push(`RRULE:FREQ=DAILY;UNTIL=${dtUntilCompact}`);
    lines.push(`SUMMARY:⏰ ${isDe ? 'START' : 'START'}: ${b.title}`);
    lines.push(`DESCRIPTION:${b.desc.replace(/\n/g, ' ')}`);

    if (store.alarms.startAlarmsEnabled) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${isDe ? 'Beginnt jetzt' : 'Task begins now'}: ${b.title}`);
      lines.push('TRIGGER:PT0M');
      lines.push('END:VALARM');
    }

    if (store.alarms.preWarningMinutes === 5 && b.durationMins > 10) {
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(
        `DESCRIPTION:${isDe ? 'Noch 5 Min.' : '5 min remaining'}: ${b.title}`
      );
      lines.push(`TRIGGER:PT${Math.max(1, b.durationMins - 5)}M`);
      lines.push('END:VALARM');
    }

    lines.push('END:VEVENT');

    // 2. Explicit Task-Finish Checkpoint Event at b.end with TRIGGER:PT0M
    // Android Google Calendar and iOS Calendar both reliably fire DTSTART PT0M alarms even when locked
    if (store.alarms.endAlarmsEnabled) {
      const endTotalMins = timeToMinutes(b.end);
      const markerEndMins = Math.min(23 * 60 + 59, endTotalMins + 5);
      const mEh = String(Math.floor(markerEndMins / 60)).padStart(2, '0');
      const mEm = String(markerEndMins % 60).padStart(2, '0');
      const finishDesc = nextBlock
        ? isDe
          ? `Aufgabe beendet: ${b.title}. Als Nächstes: ${nextBlock.title} (${nextBlock.start}).`
          : `Task finished: ${b.title}. Up next: ${nextBlock.title} (${nextBlock.start}).`
        : isDe
          ? `Aufgabe beendet: ${b.title}. Letzter Block des Tages!`
          : `Task finished: ${b.title}. Final block of the day!`;

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:takt-finish-${b.id}-${dtStartCompact}@takt.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART:${dtStartCompact}T${eh}${em}00`);
      lines.push(`DTEND:${dtStartCompact}T${mEh}${mEm}00`);
      lines.push(`RRULE:FREQ=DAILY;UNTIL=${dtUntilCompact}`);
      lines.push(`SUMMARY:✅ ${isDe ? 'ENDE' : 'FINISHED'}: ${b.title}`);
      lines.push(`DESCRIPTION:${finishDesc}`);
      lines.push('BEGIN:VALARM');
      lines.push('ACTION:DISPLAY');
      lines.push(`DESCRIPTION:${finishDesc}`);
      lines.push('TRIGGER:PT0M');
      lines.push('END:VALARM');
      lines.push('END:VEVENT');
    }
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

