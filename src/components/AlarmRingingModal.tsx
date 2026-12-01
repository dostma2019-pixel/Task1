import React from 'react';
import { BellRing, Check, Clock, Play, X } from 'lucide-react';
import { CATEGORIES } from '../data/schedule';
import { UI_TEXT } from '../i18n/translations';
import type { ActiveAlarmEvent, Language } from '../types/timetable';

interface AlarmRingingModalProps {
  alarm: ActiveAlarmEvent | null;
  lang: Language;
  onDismiss: () => void;
  onSnooze: () => void;
  onStartFocusTimer: (blockId: string) => void;
  onMarkComplete: (blockId: string) => void;
}

export const AlarmRingingModal: React.FC<AlarmRingingModalProps> = ({
  alarm,
  lang,
  onDismiss,
  onSnooze,
  onStartFocusTimer,
  onMarkComplete,
}) => {
  if (!alarm) return null;

  const t = UI_TEXT[lang].ringModal;
  const cat = CATEGORIES[alarm.category] || CATEGORIES.german;
  const isStart = alarm.kind === 'start';
  const isPrewarning = alarm.kind === 'prewarning';
  const isEndOrTimer = alarm.kind === 'end' || alarm.kind === 'timer';

  const heading = isStart
    ? t.timeToBegin
    : isPrewarning
    ? t.fiveLeft
    : alarm.kind === 'timer'
    ? t.focusComplete
    : t.taskFinished;

  return (
    <div
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="alarm-dialog-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A1326]/70 backdrop-blur-xs p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl surface-panel p-6 sm:p-7 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${cat.softBg} ${cat.textColor}`}
            >
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA]">
                {heading} · <span className="font-mono tabular-nums">{alarm.scheduledTime}</span>
              </p>
              <h2
                id="alarm-dialog-title"
                className="text-xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] mt-0.5"
              >
                {alarm.blockTitle}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onDismiss}
            aria-label={t.dismiss}
            className="min-w-[44px] min-h-[44px] -mr-2 -mt-2 rounded-xl flex items-center justify-center text-[#52627E] hover:text-[#0F1B33] dark:text-[#96A5C2] dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="mt-4 text-sm text-[#52627E] dark:text-[#96A5C2] leading-relaxed">
          {isStart && t.startBody}
          {isPrewarning && t.preBody}
          {isEndOrTimer &&
            (alarm.nextBlockTitle ? t.endNextBody(alarm.nextBlockTitle) : t.endFinalBody)}
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {isStart && (
            <button
              type="button"
              onClick={() => {
                onStartFocusTimer(alarm.blockId);
                onDismiss();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>{t.startTimer}</span>
            </button>
          )}

          {isEndOrTimer && (
            <button
              type="button"
              onClick={() => {
                onMarkComplete(alarm.blockId);
                onDismiss();
              }}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#12997A] hover:bg-[#0E7F65] dark:bg-[#3FD6B0] dark:hover:bg-[#2EC29D] text-white dark:text-[#08221B] text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{t.markComplete}</span>
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onSnooze}
              className="min-h-[44px] px-4 rounded-xl border border-[#0F2656]/10 dark:border-white/10 bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.1] text-[#0F1B33] dark:text-[#F1F5FF] text-sm font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Clock className="w-4 h-4" />
              <span>{t.snooze5}</span>
            </button>
            <button
              type="button"
              onClick={onDismiss}
              className="min-h-[44px] px-4 rounded-xl border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] hover:bg-[#F3F7FE] dark:hover:bg-white/[0.05] text-sm font-semibold transition-colors cursor-pointer"
            >
              {t.dismiss}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
