import React from 'react';
import { Pause, Play, RotateCcw, X } from 'lucide-react';
import { UI_TEXT } from '../i18n/translations';
import type { CategoryKey, Language } from '../types/timetable';

export interface TimerState {
  active: boolean;
  running: boolean;
  blockId: string | null;
  dateStr: string | null;
  title: string;
  category: CategoryKey;
  totalSeconds: number;
  remainingSeconds: number;
}

interface FloatingTimerBarProps {
  timer: TimerState;
  lang: Language;
  onToggle: () => void;
  onAdd5: () => void;
  onReset: () => void;
  onClose: () => void;
}

function formatTimerClock(totalSec: number): string {
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const FloatingTimerBar: React.FC<FloatingTimerBarProps> = ({
  timer,
  lang,
  onToggle,
  onAdd5,
  onReset,
  onClose,
}) => {
  if (!timer.active) return null;

  const t = UI_TEXT[lang].timer;
  const pct =
    timer.totalSeconds > 0
      ? Math.max(0, Math.min(100, (timer.remainingSeconds / timer.totalSeconds) * 100))
      : 0;

  return (
    <div className="fixed bottom-18 lg:bottom-6 left-1/2 -translate-x-1/2 lg:left-[calc(50%+8rem)] z-40 w-[calc(100%-1.5rem)] max-w-lg rounded-2xl bg-[#0F1B33]/96 text-white backdrop-blur-md border border-white/14 shadow-[0_20px_50px_rgba(11,36,86,0.5)] overflow-hidden">
      <div className="w-full h-1 bg-white/12">
        <div
          className="h-full bg-[#38BDF8] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs sm:text-sm font-bold truncate text-white">{timer.title}</p>
          <p className="text-[11px] text-[#9CB0CF]">{timer.running ? t.running : t.paused}</p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <span className="font-mono text-base sm:text-lg font-bold tabular-nums px-2 text-[#7CC4FF]">
            {formatTimerClock(timer.remainingSeconds)}
          </span>

          <button
            type="button"
            onClick={onToggle}
            aria-label={timer.running ? t.paused : t.running}
            className="min-w-[40px] min-h-[40px] rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            {timer.running ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={onAdd5}
            aria-label="+5m"
            className="min-h-[40px] px-2.5 rounded-xl bg-white/10 hover:bg-white/18 text-xs font-semibold text-white transition-colors cursor-pointer whitespace-nowrap"
          >
            +5m
          </button>

          <button
            type="button"
            onClick={onReset}
            aria-label="Reset"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/18 text-[#D5E2F5] flex items-center justify-center transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[40px] min-h-[40px] rounded-xl hover:bg-white/12 text-[#9CB0CF] hover:text-white flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
