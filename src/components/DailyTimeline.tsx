import React, { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  CalendarRange,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Coffee,
  Dumbbell,
  FileText,
  Film,
  GraduationCap,
  Landmark,
  List,
  Mic,
  Pencil,
  PenTool,
  Play,
  Plus,
  Shuffle,
  SlidersHorizontal,
  Train,
  Utensils,
} from 'lucide-react';
import {
  CATEGORIES,
  formatDuration,
  formatNiceDate,
  formatShortDate,
  formatShortWeekday,
  getTodayStr,
  parseDateStr,
  resolveBlocksForDay,
  timeToMinutes,
} from '../data/schedule';
import {
  UI_TEXT,
  getLocalizedCategoryName,
  getLocalizedCommuteIdea,
  getLocalizedPlanSubtitle,
  getLocalizedPlanTitle,
} from '../i18n/translations';
import type {
  CategoryKey,
  CommuteIdea,
  Language,
  ResolvedBlock,
  TimetableStore,
} from '../types/timetable';

interface DailyTimelineProps {
  store: TimetableStore;
  lang: Language;
  allDates: string[];
  selectedDate: string;
  onSelectDate: (dateStr: string) => void;
  blocks: ResolvedBlock[];
  commutePool: CommuteIdea[];
  dayCompletionMap: Record<string, number>;
  dayReflection: string;
  onSaveReflection: (text: string) => void;
  wakePreset: '07:00' | '07:30';
  onChangeWakePreset: (preset: '07:00' | '07:30') => void;
  masterAlarmsEnabled: boolean;
  nowMinutes: number;
  activeTimerBlockId: string | null;
  activeTimerDateStr: string | null;
  onToggleComplete: (blockId: string, dateOverride?: string) => void;
  onCompleteAllDay: () => void;
  onResetDay: () => void;
  onStartTimer: (blockId: string) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onEditBlock: (block: ResolvedBlock) => void;
  onOpenNewBlock: () => void;
  onOpenStudio: () => void;
  onShuffleCommute: () => void;
  onSelectCommuteIdea: (ideaId: string) => void;
}

function getBlockIcon(blockId: string, category: CategoryKey) {
  switch (blockId) {
    case 'b01':
    case 'b11':
      return Dumbbell;
    case 'b02':
      return BookOpen;
    case 'b03':
      return Coffee;
    case 'b04':
      return PenTool;
    case 'b05':
      return Train;
    case 'b06':
      return GraduationCap;
    case 'b07':
    case 'b14':
      return Utensils;
    case 'b08':
      return FileText;
    case 'b09':
      return ClipboardCheck;
    case 'b10':
      return Mic;
    case 'b12':
    case 'b15':
      return BookOpen;
    case 'b13':
      return Landmark;
    case 'b16':
      return Film;
    default:
      if (category === 'sport') return Dumbbell;
      if (category === 'finance') return Landmark;
      if (category === 'commute') return Train;
      if (category === 'course') return GraduationCap;
      if (category === 'leisure') return Film;
      if (category === 'break') return Coffee;
      return BookOpen;
  }
}

export const DailyTimeline: React.FC<DailyTimelineProps> = ({
  store,
  lang,
  allDates,
  selectedDate,
  onSelectDate,
  blocks,
  commutePool,
  dayCompletionMap,
  dayReflection,
  onSaveReflection,
  wakePreset,
  onChangeWakePreset,
  masterAlarmsEnabled,
  nowMinutes,
  activeTimerBlockId,
  activeTimerDateStr,
  onToggleComplete,
  onCompleteAllDay,
  onResetDay,
  onStartTimer,
  onToggleBlockAlarm,
  onEditBlock,
  onOpenNewBlock,
  onOpenStudio,
  onShuffleCommute,
  onSelectCommuteIdea,
}) => {
  const t = UI_TEXT[lang].daily;
  const [subMode, setSubMode] = useState<'day' | 'week'>('day');
  const [activeFilter, setActiveFilter] = useState<'all' | CategoryKey>('all');
  const [commutePickerOpen, setCommutePickerOpen] = useState(false);
  const [reflectionDraft, setReflectionDraft] = useState(dayReflection);
  const [reflectionSavedFeedback, setReflectionSavedFeedback] = useState(false);

  useEffect(() => {
    setReflectionDraft(dayReflection);
  }, [dayReflection, selectedDate]);

  const dayIdx = Math.max(0, allDates.indexOf(selectedDate));
  const todayStr = getTodayStr();
  const isViewingToday = selectedDate === todayStr;

  // Build Monday-aligned 7-day week around selectedDate (clamped to plan range)
  const weekDates = useMemo(() => {
    const dt = parseDateStr(selectedDate);
    const weekdayMon0 = (dt.getDay() + 6) % 7; // Mon=0..Sun=6
    const startIdx = Math.max(
      0,
      Math.min(Math.max(0, allDates.length - 7), dayIdx - weekdayMon0)
    );
    return allDates.slice(startIdx, startIdx + 7);
  }, [allDates, dayIdx, selectedDate]);

  const totalBlocks = blocks.length;
  const doneBlocks = blocks.filter((b) => b.isDone).length;
  const totalMins = blocks.reduce((acc, b) => acc + b.durationMins, 0);
  const doneMins = blocks.filter((b) => b.isDone).reduce((acc, b) => acc + b.durationMins, 0);
  const pct = totalBlocks > 0 ? Math.round((doneBlocks / totalBlocks) * 100) : 0;

  // Progress Ring SVG math
  const dialR = 31;
  const dialCirc = 2 * Math.PI * dialR;
  const dialOffset = dialCirc * (1 - pct / 100);

  // Live block or next upcoming block when viewing Today
  const liveBlock = isViewingToday
    ? blocks.find((b) => nowMinutes >= timeToMinutes(b.start) && nowMinutes < timeToMinutes(b.end))
    : undefined;
  const upcomingBlock =
    isViewingToday && !liveBlock
      ? blocks.find((b) => timeToMinutes(b.start) > nowMinutes)
      : undefined;

  const filterCounts: Record<string, number> = { all: blocks.length };
  blocks.forEach((b) => {
    filterCounts[b.category] = (filterCounts[b.category] || 0) + 1;
  });

  const filterOptions: Array<{ key: 'all' | CategoryKey; label: string }> = [
    { key: 'all', label: t.allFilter },
    ...(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => ({
      key,
      label: getLocalizedCategoryName(
        key,
        store.categoryNames[key],
        CATEGORIES[key].defaultLabel,
        lang
      ),
    })),
  ];

  const visibleBlocks =
    activeFilter === 'all' ? blocks : blocks.filter((b) => b.category === activeFilter);

  const planTitle = getLocalizedPlanTitle(store.planTitle, lang);
  const planSubtitle = getLocalizedPlanSubtitle(store.planSubtitle, lang);

  // Weekly grid data (7 days resolved blocks)
  const weekGridColumns = useMemo(() => {
    if (subMode !== 'week') return [];
    return weekDates.map((dStr) => ({
      dateStr: dStr,
      blocks: resolveBlocksForDay(store, dStr, lang),
    }));
  }, [subMode, weekDates, store, lang]);

  const handleReflectionSave = () => {
    onSaveReflection(reflectionDraft.trim());
    setReflectionSavedFeedback(true);
    window.setTimeout(() => setReflectionSavedFeedback(false), 1800);
  };

  const shiftWeek = (delta: number) => {
    const nextIdx = Math.max(0, Math.min(allDates.length - 1, dayIdx + delta));
    onSelectDate(allDates[nextIdx]);
  };

  return (
    <div className="space-y-5">
      {/* Vivid Royal-Blue Academic Hero Banner */}
      <section className="surface-royal-hero rounded-3xl p-5 sm:p-7 text-white">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-white/85">
              <button
                type="button"
                onClick={onOpenStudio}
                className="font-semibold hover:underline cursor-pointer truncate max-w-[260px] sm:max-w-none"
              >
                {planTitle}
              </button>
              <span aria-hidden="true" className="opacity-50">
                ·
              </span>
              <span className="font-mono tabular-nums text-white/80">
                {t.dayOf(dayIdx + 1, allDates.length)}
              </span>
              {isViewingToday && (
                <>
                  <span aria-hidden="true" className="opacity-50">
                    ·
                  </span>
                  <span className="font-semibold text-[#B9F6CA]">{t.todayBadge}</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 sm:gap-3">
              <button
                type="button"
                disabled={dayIdx <= 0}
                onClick={() => dayIdx > 0 && onSelectDate(allDates[dayIdx - 1])}
                aria-label={t.prevDay}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-white truncate">
                {formatNiceDate(selectedDate, lang)}
              </h1>

              <button
                type="button"
                disabled={dayIdx >= allDates.length - 1}
                onClick={() => dayIdx < allDates.length - 1 && onSelectDate(allDates[dayIdx + 1])}
                aria-label={t.nextDay}
                className="min-w-[40px] min-h-[40px] rounded-xl bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {planSubtitle && (
              <p className="text-xs sm:text-sm text-white/80 truncate">{planSubtitle}</p>
            )}
          </div>

          {/* Crisp White Circular Progress Ring */}
          <div className="flex items-center justify-between md:justify-end gap-4 pt-4 md:pt-0 border-t md:border-t-0 border-white/15 shrink-0">
            <div className="space-y-0.5 text-left md:text-right">
              <p className="text-xs text-white/75">{t.dailyProgress}</p>
              <p className="font-mono text-sm font-bold text-white tabular-nums">
                {doneBlocks} / {totalBlocks} {t.blocks}
              </p>
              <p className="font-mono text-xs text-white/80 tabular-nums">
                {(doneMins / 60).toFixed(1)}h {t.of} {(totalMins / 60).toFixed(1)}h
              </p>
            </div>

            <div className="relative w-[72px] h-[72px] flex items-center justify-center shrink-0">
              <svg className="w-[72px] h-[72px] -rotate-90" viewBox="0 0 72 72" aria-hidden="true">
                <circle
                  cx="36"
                  cy="36"
                  r={dialR}
                  fill="none"
                  stroke="rgba(255,255,255,0.22)"
                  strokeWidth="5"
                />
                <circle
                  cx="36"
                  cy="36"
                  r={dialR}
                  fill="none"
                  stroke={pct === 100 ? '#7CF5B4' : '#FFFFFF'}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={dialCirc}
                  strokeDashoffset={dialOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <span className="absolute font-mono text-sm font-bold tabular-nums text-white">
                {pct}%
              </span>
            </div>
          </div>
        </div>

        {/* Live Now / Up Next Spotlight Strip */}
        {(liveBlock || upcomingBlock) && (
          <div className="mt-5 rounded-2xl bg-white/14 backdrop-blur-xs border border-white/18 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {liveBlock ? (
              <>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white/85 tabular-nums">
                    {t.happeningNow} · {liveBlock.start} – {liveBlock.end} ·{' '}
                    {t.remaining(Math.max(0, timeToMinutes(liveBlock.end) - nowMinutes))}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                    {liveBlock.title}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onStartTimer(liveBlock.id)}
                    className="min-h-[40px] px-3.5 rounded-xl bg-white text-[#0B6EFD] hover:bg-[#F0F6FF] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>{t.focusNow}</span>
                  </button>
                  {!liveBlock.isDone && (
                    <button
                      type="button"
                      onClick={() => onToggleComplete(liveBlock.id)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                      <span>{t.markDone}</span>
                    </button>
                  )}
                </div>
              </>
            ) : upcomingBlock ? (
              <>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-white/85 tabular-nums">
                    {t.upNext} · {upcomingBlock.start} – {upcomingBlock.end} ·{' '}
                    {t.startsIn(Math.max(0, timeToMinutes(upcomingBlock.start) - nowMinutes))}
                  </p>
                  <p className="text-sm sm:text-base font-bold text-white truncate mt-0.5">
                    {upcomingBlock.title}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onStartTimer(upcomingBlock.id)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-white/18 hover:bg-white/28 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>{t.focusNow}</span>
                </button>
              </>
            ) : null}
          </div>
        )}
      </section>

      {/* Crisp White Week Strip & Controls Card (Signature Coral Active Day Circle) */}
      <section className="surface-panel rounded-3xl p-4 sm:p-5 space-y-4">
        {/* Week Range Navigation + Day/Week Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={dayIdx < 7}
              onClick={() => shiftWeek(-7)}
              aria-label={t.prevWeek}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-[#EFF5FF] hover:bg-[#E1EDFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#0F1B33] dark:text-[#F1F5FF] flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs sm:text-sm font-semibold text-[#0F1B33] dark:text-[#F1F5FF] tabular-nums">
              {weekDates.length > 0 &&
                `${formatShortDate(weekDates[0], lang)} – ${formatShortDate(
                  weekDates[weekDates.length - 1],
                  lang
                )}`}
            </span>
            <button
              type="button"
              disabled={dayIdx + 7 >= allDates.length}
              onClick={() => shiftWeek(7)}
              aria-label={t.nextWeek}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-[#EFF5FF] hover:bg-[#E1EDFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#0F1B33] dark:text-[#F1F5FF] flex items-center justify-center transition-colors disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Day List vs 7-Day Timetable Grid Segmented Switch */}
          <div className="inline-flex p-1 rounded-xl bg-[#EFF4FC] dark:bg-[#0B1222] border border-[#0F2656]/8 dark:border-white/8">
            <button
              type="button"
              onClick={() => setSubMode('day')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subMode === 'day'
                  ? 'bg-[#0B6EFD] text-white shadow-xs'
                  : 'text-[#52627E] dark:text-[#96A5C2] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>{t.dayView}</span>
            </button>
            <button
              type="button"
              onClick={() => setSubMode('week')}
              className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                subMode === 'week'
                  ? 'bg-[#0B6EFD] text-white shadow-xs'
                  : 'text-[#52627E] dark:text-[#96A5C2] hover:text-[#0F1B33] dark:hover:text-white'
              }`}
            >
              <CalendarRange className="w-3.5 h-3.5" />
              <span>{t.weekView}</span>
            </button>
          </div>
        </div>

        {/* 7-Day Horizontal Date Ribbon with Signature Coral Active Circle */}
        <div className="grid grid-cols-7 gap-1 sm:gap-2">
          {weekDates.map((dStr) => {
            const dt = parseDateStr(dStr);
            const dayNum = dt.getDate();
            const isSelected = dStr === selectedDate;
            const isToday = dStr === todayStr;
            const completedCount = dayCompletionMap[dStr] || 0;
            const ratio = totalBlocks > 0 ? Math.min(1, completedCount / totalBlocks) : 0;

            return (
              <button
                key={dStr}
                type="button"
                onClick={() => onSelectDate(dStr)}
                className={`flex flex-col items-center justify-center py-2 px-1 rounded-2xl transition-colors cursor-pointer min-h-[68px] ${
                  isSelected
                    ? 'bg-[#FFF1F1] dark:bg-[#2E171D]'
                    : 'hover:bg-[#F2F6FD] dark:hover:bg-white/[0.05]'
                }`}
              >
                <span
                  className={`text-[11px] font-semibold ${
                    isSelected
                      ? 'text-[#EF4747] dark:text-[#FF7A7A]'
                      : isToday
                      ? 'text-[#0B6EFD] dark:text-[#60A5FA]'
                      : 'text-[#64748B] dark:text-[#8E9EB8]'
                  }`}
                >
                  {formatShortWeekday(dStr, lang)}
                </span>

                <div
                  className={`w-9 h-9 mt-1 rounded-full flex items-center justify-center font-mono text-sm font-bold tabular-nums transition-all ${
                    isSelected
                      ? 'bg-[#EF4747] text-white shadow-[0_6px_14px_-4px_rgba(239,71,71,0.55)]'
                      : isToday
                      ? 'bg-[#E3EEFF] dark:bg-[#173059] text-[#0B6EFD] dark:text-[#7CC4FF]'
                      : 'text-[#0F1B33] dark:text-[#F1F5FF]'
                  }`}
                >
                  {dayNum}
                </div>

                {/* Subtle completion bar underneath each date */}
                <div className="w-6 h-1 rounded-full bg-[#E2EAF6] dark:bg-white/10 overflow-hidden mt-1.5">
                  <div
                    className={`h-full rounded-full transition-all ${
                      ratio === 1
                        ? 'bg-[#12997A] dark:bg-[#3FD6B0]'
                        : isSelected
                        ? 'bg-[#EF4747]'
                        : 'bg-[#0B6EFD]'
                    }`}
                    style={{ width: `${Math.round(ratio * 100)}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Clean Action & Wake Preset Strip */}
        <div className="pt-3 border-t border-[#0F2656]/8 dark:border-white/8 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2] whitespace-nowrap">
              {t.wake}
            </span>
            <div className="inline-flex p-0.5 rounded-xl bg-[#EFF4FC] dark:bg-[#0B1222] border border-[#0F2656]/8 dark:border-white/8">
              {(['07:00', '07:30'] as const).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => onChangeWakePreset(preset)}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono font-semibold tabular-nums transition-colors cursor-pointer ${
                    wakePreset === preset
                      ? 'bg-white dark:bg-[#1A2844] text-[#0B6EFD] dark:text-[#7CC4FF] shadow-xs'
                      : 'text-[#64748B] dark:text-[#8E9EB8]'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenNewBlock}
              className="min-h-[38px] px-3.5 rounded-xl text-xs font-semibold bg-[#0B6EFD] hover:bg-[#095AD4] text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{t.addBlock}</span>
            </button>
            <button
              type="button"
              onClick={onOpenStudio}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#E0ECFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#0B6EFD] dark:text-[#8BC4FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{t.editTimetable}</span>
            </button>
            <button
              type="button"
              onClick={onCompleteAllDay}
              className="min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-[#E5F9F2] hover:bg-[#D2F4E8] dark:bg-[#13322F] dark:hover:bg-[#1B423E] text-[#0B735C] dark:text-[#6EE7C8] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.completeAll}
            </button>
            <button
              type="button"
              onClick={onResetDay}
              className="min-h-[38px] px-2.5 rounded-xl text-xs font-medium text-[#64748B] hover:text-[#EF4747] dark:text-[#96A5C2] dark:hover:text-[#FF7A7A] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.reset}
            </button>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* VIEW MODE A: 7-DAY PASTEL TIMETABLE GRID (Inspired by Reference UI)   */}
      {/* ===================================================================== */}
      {subMode === 'week' ? (
        <section className="surface-panel rounded-3xl p-4 sm:p-6 space-y-4">
          <p className="text-xs text-[#64748B] dark:text-[#96A5C2]">{t.weekRangeHint}</p>

          <div className="overflow-x-auto pb-2 -mx-1 px-1">
            <div className="min-w-[760px] grid grid-cols-7 gap-2">
              {weekGridColumns.map((col) => {
                const isSelected = col.dateStr === selectedDate;
                const dayNum = parseDateStr(col.dateStr).getDate();
                return (
                  <div key={col.dateStr} className="space-y-2">
                    {/* Day Column Header */}
                    <button
                      type="button"
                      onClick={() => {
                        onSelectDate(col.dateStr);
                        setSubMode('day');
                      }}
                      className={`w-full py-2 px-1 rounded-2xl flex flex-col items-center justify-center transition-colors cursor-pointer ${
                        isSelected
                          ? 'bg-[#EF4747] text-white shadow-xs'
                          : 'bg-[#F3F7FE] dark:bg-[#17233A] text-[#0F1B33] dark:text-[#F1F5FF] hover:bg-[#E5F0FF] dark:hover:bg-[#1E2E4A]'
                      }`}
                    >
                      <span className="text-[11px] font-semibold opacity-80">
                        {formatShortWeekday(col.dateStr, lang)}
                      </span>
                      <span className="font-mono text-sm font-bold tabular-nums">{dayNum}</span>
                    </button>

                    {/* Pastel Subject Blocks Stack */}
                    <div className="space-y-1.5">
                      {col.blocks.map((block) => {
                        const cat = CATEGORIES[block.category] || CATEGORIES.german;
                        return (
                          <button
                            key={block.id}
                            type="button"
                            onClick={() => {
                              onSelectDate(col.dateStr);
                              setSubMode('day');
                            }}
                            className={`w-full text-left p-2.5 rounded-xl transition-all cursor-pointer ${cat.weekCellBg} ${
                              block.isDone ? 'opacity-65' : ''
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="font-mono text-[10px] font-semibold tabular-nums opacity-80">
                                {block.start}
                              </span>
                              {block.isDone && (
                                <Check className="w-3 h-3 shrink-0 stroke-[3]" />
                              )}
                            </div>
                            <p
                              className={`text-[11px] font-bold leading-snug mt-0.5 line-clamp-2 ${
                                block.isDone ? 'line-through' : ''
                              }`}
                            >
                              {block.title}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      ) : (
        /* ===================================================================== */
        /* VIEW MODE B: PERFECTED DAILY TIMELINE WITH PASTEL SUBJECT CARDS        */
        /* ===================================================================== */
        <>
          {/* Category Filter Strip */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {filterOptions.map((opt) => {
              const isActive = activeFilter === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setActiveFilter(opt.key)}
                  className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-[#0B6EFD] text-white shadow-xs'
                      : 'bg-white dark:bg-[#131D31] text-[#52627E] dark:text-[#96A5C2] border border-[#0F2656]/8 dark:border-white/8 hover:text-[#0B6EFD] dark:hover:text-white'
                  }`}
                >
                  {opt.label}{' '}
                  <span className="font-mono tabular-nums opacity-75">
                    {filterCounts[opt.key] || 0}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Crisp Pastel-Tinted Daily Schedule */}
          <section className="surface-panel rounded-3xl p-4 sm:p-6">
            {visibleBlocks.length === 0 ? (
              <div className="py-10 text-center space-y-3">
                <p className="text-base font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                  {t.noBlocksTitle}
                </p>
                <div className="flex items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveFilter('all')}
                    className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-[#EFF5FF] dark:bg-white/8 text-[#0B6EFD] dark:text-white cursor-pointer"
                  >
                    {t.showAll}
                  </button>
                  <button
                    type="button"
                    onClick={onOpenNewBlock}
                    className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-[#0B6EFD] text-white cursor-pointer"
                  >
                    {t.addBlock}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {visibleBlocks.map((block, index) => {
                  const cat = CATEGORIES[block.category] || CATEGORIES.german;
                  const catLabel = getLocalizedCategoryName(
                    block.category,
                    store.categoryNames[block.category],
                    cat.defaultLabel,
                    lang
                  );
                  const Icon = getBlockIcon(block.id, block.category);
                  const startMins = timeToMinutes(block.start);
                  const endMins = timeToMinutes(block.end);
                  const isCurrent = isViewingToday && nowMinutes >= startMins && nowMinutes < endMins;
                  const elapsedMins = isCurrent ? nowMinutes - startMins : 0;
                  const remainingMins = isCurrent ? Math.max(0, endMins - nowMinutes) : 0;
                  const livePct = isCurrent
                    ? Math.min(100, Math.round((elapsedMins / block.durationMins) * 100))
                    : 0;
                  const isTimerActiveHere =
                    activeTimerBlockId === block.id && activeTimerDateStr === selectedDate;
                  const isLast = index === visibleBlocks.length - 1;
                  const localizedCommute = block.commuteSuggestion
                    ? getLocalizedCommuteIdea(block.commuteSuggestion, lang)
                    : null;

                  return (
                    <div key={block.id} className="flex items-stretch gap-3 sm:gap-4">
                      {/* Left Time Column + Continuous Rail */}
                      <div className="flex flex-col items-center w-14 sm:w-[70px] shrink-0 pt-2">
                        <span
                          className={`font-mono text-xs sm:text-sm font-bold tabular-nums leading-none ${
                            isCurrent
                              ? 'text-[#0B6EFD] dark:text-[#60A5FA]'
                              : block.isDone
                              ? 'text-[#94A3B8] dark:text-[#52627E]'
                              : 'text-[#0F1B33] dark:text-[#F1F5FF]'
                          }`}
                        >
                          {block.start}
                        </span>
                        <span className="font-mono text-[10px] text-[#7B8CA6] dark:text-[#6B7E9E] tabular-nums mt-1">
                          {formatDuration(block.durationMins, lang)}
                        </span>
                        {!isLast && (
                          <div
                            aria-hidden="true"
                            className="w-[2px] flex-1 mt-2 rounded-full bg-[#E1EAF8] dark:bg-white/10 min-h-[20px]"
                          />
                        )}
                      </div>

                      {/* Pastel Color-Coded Schedule Block Card */}
                      <div
                        className={`relative flex-1 min-w-0 rounded-2xl border p-3.5 sm:p-4 transition-all overflow-hidden ${
                          isCurrent
                            ? `${cat.cardBg} border-[#0B6EFD] ring-2 ring-[#0B6EFD]/18 dark:ring-[#60A5FA]/25`
                            : block.isDone
                            ? 'bg-[#F8FAFD] dark:bg-[#11192A] border-[#E4ECF7] dark:border-white/7 opacity-80'
                            : `${cat.cardBg} ${cat.cardBorder} hover:brightness-[0.985] dark:hover:brightness-110`
                        }`}
                      >
                        {/* Live Progress Hairline on Active Block */}
                        {isCurrent && (
                          <div
                            aria-hidden="true"
                            className="absolute top-0 left-0 right-0 h-[3px] bg-[#0B6EFD]/15"
                          >
                            <div
                              className="h-full bg-[#0B6EFD] dark:bg-[#60A5FA]"
                              style={{ width: `${livePct}%` }}
                            />
                          </div>
                        )}

                        <div className="flex items-start gap-3">
                          {/* Tactile Complete Circle */}
                          <button
                            type="button"
                            onClick={() => onToggleComplete(block.id)}
                            aria-label={block.title}
                            className={`mt-0.5 w-10 h-10 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                              block.isDone
                                ? 'bg-[#12997A] dark:bg-[#3FD6B0] text-white dark:text-[#08221B] shadow-xs'
                                : isCurrent
                                ? 'bg-[#0B6EFD] text-white shadow-sm'
                                : `bg-white/85 dark:bg-black/25 ${cat.textColor} hover:scale-105`
                            }`}
                          >
                            {block.isDone ? (
                              <Check className="w-5 h-5 stroke-[2.75]" />
                            ) : (
                              <Icon className="w-[18px] h-[18px]" />
                            )}
                          </button>

                          {/* Block Content */}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                              <span className={`font-semibold ${cat.textColor}`}>{catLabel}</span>
                              <span aria-hidden="true" className="text-[#94A3B8]">
                                ·
                              </span>
                              <span className="font-mono font-medium tabular-nums text-[#52627E] dark:text-[#9CB0CF]">
                                {block.start} – {block.end}
                              </span>
                              {isCurrent && (
                                <>
                                  <span aria-hidden="true" className="text-[#94A3B8]">
                                    ·
                                  </span>
                                  <span className="font-bold text-[#0B6EFD] dark:text-[#60A5FA] tabular-nums">
                                    {t.live} · {t.remaining(remainingMins)}
                                  </span>
                                </>
                              )}
                              {block.isDayOnly && (
                                <>
                                  <span aria-hidden="true" className="text-[#94A3B8]">
                                    ·
                                  </span>
                                  <span className="italic text-[#64748B] dark:text-[#96A5C2]">
                                    {t.addedToday}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3
                              className={`mt-1 text-base font-bold tracking-tight leading-snug ${
                                block.isDone
                                  ? 'line-through text-[#7B8CA6] dark:text-[#657796]'
                                  : 'text-[#0F1B33] dark:text-[#F1F5FF]'
                              }`}
                            >
                              {block.title}
                            </h3>

                            {block.desc && (
                              <p className="mt-0.5 text-xs sm:text-sm text-[#4A5A75] dark:text-[#9CB0CF] leading-relaxed">
                                {block.desc}
                              </p>
                            )}

                            {/* Commute Immersion Box */}
                            {block.commuteSuggestion && localizedCommute && (
                              <div className="mt-3 rounded-xl bg-white/80 dark:bg-black/25 border border-[#0F2656]/8 dark:border-white/8 p-3">
                                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                                  <div className="min-w-0">
                                    <p className="text-[11px] font-semibold text-[#A8530E] dark:text-[#FBC483]">
                                      {t.commuteImmersion} · {localizedCommute.formatLabel} ·{' '}
                                      {block.commuteSuggestion.durationHint}
                                    </p>
                                    <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF] mt-0.5">
                                      {localizedCommute.title}
                                    </p>
                                    <p className="text-xs text-[#52627E] dark:text-[#9CB0CF] mt-0.5 leading-relaxed">
                                      {localizedCommute.desc}
                                    </p>
                                  </div>

                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <button
                                      type="button"
                                      onClick={onShuffleCommute}
                                      className="min-h-[36px] px-3 rounded-xl text-xs font-semibold bg-[#FDEBD6] hover:bg-[#FADAB6] dark:bg-[#3A2717] dark:hover:bg-[#4D341F] text-[#964B0F] dark:text-[#FBC483] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <Shuffle className="w-3.5 h-3.5" />
                                      <span>{t.shuffle}</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setCommutePickerOpen((prev) => !prev)}
                                      className="min-h-[36px] px-3 rounded-xl text-xs font-semibold bg-white dark:bg-white/8 border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                                    >
                                      <span>{t.library}</span>
                                      <ChevronDown
                                        className={`w-3.5 h-3.5 transition-transform ${
                                          commutePickerOpen ? 'rotate-180' : ''
                                        }`}
                                      />
                                    </button>
                                  </div>
                                </div>

                                {commutePickerOpen && (
                                  <div className="mt-3 pt-3 border-t border-[#0F2656]/8 dark:border-white/8 grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {commutePool.map((idea) => {
                                      const loc = getLocalizedCommuteIdea(idea, lang);
                                      const isPicked = block.commuteSuggestion?.id === idea.id;
                                      return (
                                        <button
                                          key={idea.id}
                                          type="button"
                                          onClick={() => {
                                            onSelectCommuteIdea(idea.id);
                                            setCommutePickerOpen(false);
                                          }}
                                          className={`text-left p-2.5 rounded-xl border transition-colors cursor-pointer ${
                                            isPicked
                                              ? 'border-[#0B6EFD] bg-[#EFF6FF] dark:bg-[#13294D]'
                                              : 'border-[#0F2656]/8 dark:border-white/8 bg-white dark:bg-[#121B2E] hover:border-[#0B6EFD]/40'
                                          }`}
                                        >
                                          <p className="text-[11px] font-semibold text-[#A8530E] dark:text-[#FBC483]">
                                            {loc.formatLabel} · {idea.durationHint}
                                          </p>
                                          <p className="text-xs font-bold text-[#0F1B33] dark:text-[#F1F5FF] mt-0.5">
                                            {loc.title}
                                          </p>
                                        </button>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Study Note */}
                            {block.note && (
                              <div className="mt-2.5 pt-2 border-t border-dashed border-[#0F2656]/12 dark:border-white/12 text-xs text-[#2B3B56] dark:text-[#C5D3EA] leading-relaxed whitespace-pre-wrap break-words">
                                <span className="font-bold text-[#0B6EFD] dark:text-[#7CC4FF] mr-1.5">
                                  {t.noteLabel}
                                </span>
                                {block.note}
                              </div>
                            )}
                          </div>

                          {/* Right Quick Action Icons */}
                          <div className="flex flex-col sm:flex-row items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onStartTimer(block.id)}
                              aria-label={`${t.startFocusHint}: ${block.title}`}
                              title={t.startFocusHint}
                              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                isTimerActiveHere
                                  ? 'bg-[#0B6EFD] text-white shadow-xs'
                                  : 'bg-white/75 dark:bg-black/20 text-[#475569] hover:text-[#0B6EFD] dark:text-[#9CB0CF] dark:hover:text-[#7CC4FF] hover:bg-white dark:hover:bg-white/10'
                              }`}
                            >
                              <Play className="w-4 h-4 fill-current" />
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleBlockAlarm(block.id)}
                              aria-label={block.title}
                              title={
                                !masterAlarmsEnabled
                                  ? t.alarmPausedHint
                                  : block.alarmMuted
                                  ? t.alarmMutedHint
                                  : t.alarmActiveHint
                              }
                              className={`min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                                !masterAlarmsEnabled || block.alarmMuted
                                  ? 'bg-white/50 dark:bg-black/15 text-[#94A3B8] dark:text-[#4F607D]'
                                  : 'bg-white/75 dark:bg-black/20 text-[#475569] hover:text-[#0F1B33] dark:text-[#9CB0CF] dark:hover:text-white hover:bg-white dark:hover:bg-white/10'
                              }`}
                            >
                              {!masterAlarmsEnabled || block.alarmMuted ? (
                                <BellOff className="w-4 h-4" />
                              ) : (
                                <Bell className="w-4 h-4" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => onEditBlock(block)}
                              aria-label={`${t.editBlockHint}: ${block.title}`}
                              title={t.editBlockHint}
                              className="min-w-[40px] min-h-[40px] rounded-xl bg-white/75 dark:bg-black/20 text-[#475569] hover:text-[#0B6EFD] dark:text-[#9CB0CF] dark:hover:text-[#7CC4FF] hover:bg-white dark:hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      {/* Daily Study Journal & Reflection Card */}
      <section className="surface-panel rounded-3xl p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.reflectionTitle}
            </h2>
            <p className="text-xs text-[#64748B] dark:text-[#96A5C2] mt-0.5">
              {t.reflectionSubtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={handleReflectionSave}
            className="min-h-[40px] px-4 rounded-xl text-xs font-semibold bg-[#0B6EFD] hover:bg-[#095AD4] text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            {reflectionSavedFeedback ? t.saved : t.saveReflection}
          </button>
        </div>

        <textarea
          rows={3}
          maxLength={1000}
          value={reflectionDraft}
          onChange={(e) => setReflectionDraft(e.target.value)}
          placeholder={t.reflectionPlaceholder}
          className="w-full px-4 py-3 rounded-2xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] placeholder:text-[#8697B2] dark:placeholder:text-[#5D7091] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD] resize-none leading-relaxed"
        />
      </section>
    </div>
  );
};
