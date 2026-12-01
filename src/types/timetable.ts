export type CategoryKey =
  | 'german'
  | 'sport'
  | 'commute'
  | 'course'
  | 'finance'
  | 'leisure'
  | 'break';

export type AlarmSoundProfile = 'marimba' | 'bell' | 'pulse' | 'classic';

export type Language = 'en' | 'de';

export type AppView = 'daily' | 'calendar' | 'history' | 'studio' | 'alarms' | 'analytics';

export interface CommuteIdea {
  id: string;
  title: string;
  format: 'Podcast' | 'Film & Series' | 'Reading' | 'Audio & News' | 'Active Recall';
  desc: string;
  durationHint: string;
  isCustom?: boolean;
}

export interface BaseBlock {
  id: string;
  start: string; // HH:MM
  end: string;   // HH:MM
  title: string;
  desc: string;
  category: CategoryKey;
  isCommute?: boolean;
}

export interface CustomBlockOverride {
  title?: string;
  desc?: string;
  category?: CategoryKey;
  start?: string;
  end?: string;
  note?: string;
}

export interface DayRecord {
  completed: Record<string, boolean>;
  custom: Record<string, CustomBlockOverride>;
  commuteIdeaId?: string | null;
  dayReflection?: string;
  extraBlocks?: BaseBlock[];
  hiddenBlockIds?: string[];
}

export interface HistoryEntryRecord {
  id: string; // `${dateStr}_${blockId}`
  dateStr: string;
  blockId: string;
  blockTitle: string;
  category: CategoryKey;
  startTime: string;
  endTime: string;
  durationMins: number;
  note: string;
  completedAtMs: number;
}

export interface AlarmSettings {
  masterEnabled: boolean;
  startAlarmsEnabled: boolean;
  endAlarmsEnabled: boolean;
  preWarningMinutes: 0 | 5;
  soundProfile: AlarmSoundProfile;
  vibrateEnabled: boolean;
  keepAwakeEnabled: boolean;
  mutedBlockIds: Record<string, boolean>;
}

export interface TimetableStore {
  planTitle: string;
  planSubtitle: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  categoryNames: Record<CategoryKey, string>;
  blocks: BaseBlock[]; // Editable master daily template!
  customCommuteIdeas: CommuteIdea[];
  days: Record<string, DayRecord>;
  history: Record<string, HistoryEntryRecord>; // Permanent past completion archive
  wakePreset: '07:00' | '07:30';
  alarms: AlarmSettings;
}

export interface ResolvedBlock extends BaseBlock {
  note: string;
  isDone: boolean;
  isCustomized: boolean;
  isDayOnly?: boolean;
  durationMins: number;
  commuteSuggestion: CommuteIdea | null;
  alarmMuted: boolean;
}

export interface ActiveAlarmEvent {
  uid: string;
  blockId: string;
  blockTitle: string;
  nextBlockTitle?: string;
  category: CategoryKey;
  kind: 'start' | 'end' | 'prewarning' | 'timer';
  scheduledTime: string;
  triggeredAt: number;
}
