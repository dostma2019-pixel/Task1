import React, { useMemo } from 'react';
import { Check } from 'lucide-react';
import {
  formatDateStr,
  formatMonthYear,
  formatNiceDate,
  getTodayStr,
  parseDateStr,
} from '../data/schedule';
import { UI_TEXT } from '../i18n/translations';
import type { Language } from '../types/timetable';

interface CalendarGridProps {
  lang: Language;
  allDates: string[];
  blocksPerDay: number;
  selectedDate: string;
  dayCompletionMap: Record<string, number>;
  onOpenDate: (dateStr: string) => void;
}

export const CalendarGrid: React.FC<CalendarGridProps> = ({
  lang,
  allDates,
  blocksPerDay,
  selectedDate,
  dayCompletionMap,
  onOpenDate,
}) => {
  const t = UI_TEXT[lang].calendar;
  const todayStr = getTodayStr();
  const validSet = useMemo(() => new Set(allDates), [allDates]);

  const months = useMemo(() => {
    const map = new Map<string, { year: number; month: number; title: string }>();
    allDates.forEach((dStr) => {
      const dt = parseDateStr(dStr);
      const key = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      if (!map.has(key)) {
        map.set(key, {
          year: dt.getFullYear(),
          month: dt.getMonth(),
          title: formatMonthYear(dt, lang),
        });
      }
    });
    return Array.from(map.values());
  }, [allDates, lang]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA]">
            {t.overview(allDates.length)}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] mt-1">
            {t.title}
          </h1>
          <p className="text-sm text-[#52627E] dark:text-[#96A5C2] mt-1">{t.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs text-[#52627E] dark:text-[#96A5C2]">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#F1F6FE] dark:bg-white/[0.06] border border-[#0F2656]/10 dark:border-white/10" />
            {t.notStarted}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#DCEEFF] dark:bg-[#17335E] border border-[#0B6EFD]/35" />
            {t.inProgress}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-[#12997A] dark:bg-[#3FD6B0]" />
            {t.complete}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {months.map((cfg) => {
          const firstOfMonth = new Date(cfg.year, cfg.month, 1);
          const daysInMonth = new Date(cfg.year, cfg.month + 1, 0).getDate();
          const startOffset = (firstOfMonth.getDay() + 6) % 7;

          const cells: Array<{ dateStr: string; label: string; inPlan: boolean } | null> = [];
          for (let i = 0; i < startOffset; i++) cells.push(null);

          for (let d = 1; d <= daysInMonth; d++) {
            const dt = new Date(cfg.year, cfg.month, d);
            const dateStr = formatDateStr(dt);
            cells.push({
              dateStr,
              label: String(d),
              inPlan: validSet.has(dateStr),
            });
          }

          let monthDone = 0;
          let monthTotal = 0;
          cells.forEach((c) => {
            if (c && c.inPlan) {
              monthDone += dayCompletionMap[c.dateStr] || 0;
              monthTotal += blocksPerDay;
            }
          });
          const monthPct = monthTotal > 0 ? Math.round((monthDone / monthTotal) * 100) : 0;

          return (
            <section key={cfg.title} className="surface-panel rounded-3xl p-5 sm:p-6">
              <div className="flex items-baseline justify-between mb-4">
                <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">{cfg.title}</h2>
                <span className="font-mono text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA] tabular-nums">
                  {monthPct}% {t.doneSuffix}
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 mb-2 text-center">
                {t.weekdays.map((w) => (
                  <div
                    key={w}
                    className="text-[11px] font-semibold text-[#7B8CA6] dark:text-[#6E80A0]"
                  >
                    {w}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1.5">
                {cells.map((cell, idx) => {
                  if (!cell) return <div key={`empty-${idx}`} className="aspect-square" />;

                  if (!cell.inPlan) {
                    return (
                      <div
                        key={cell.dateStr}
                        className="aspect-square rounded-xl flex items-center justify-center font-mono text-xs text-[#C4D0E3] dark:text-[#2D3952]"
                      >
                        {cell.label}
                      </div>
                    );
                  }

                  const done = dayCompletionMap[cell.dateStr] || 0;
                  const pct =
                    blocksPerDay > 0 ? Math.min(100, Math.round((done / blocksPerDay) * 100)) : 0;
                  const isSelected = cell.dateStr === selectedDate;
                  const isToday = cell.dateStr === todayStr;

                  let tileStyle =
                    'bg-[#F3F7FE] hover:bg-[#E4EEFD] dark:bg-white/[0.04] dark:hover:bg-white/[0.08] text-[#0F1B33] dark:text-[#F1F5FF] border-[#0F2656]/7 dark:border-white/[0.06]';
                  if (isSelected) {
                    tileStyle =
                      'bg-[#EF4747] hover:bg-[#DC3A3A] text-white border-transparent shadow-sm';
                  } else if (pct === 100) {
                    tileStyle =
                      'bg-[#12997A] hover:bg-[#0E7F65] dark:bg-[#3FD6B0] dark:hover:bg-[#2EC29D] text-white dark:text-[#08221B] border-transparent';
                  } else if (pct > 0) {
                    tileStyle =
                      'bg-[#DCEEFF] hover:bg-[#C6E2FF] text-[#0953C2] dark:bg-[#16325C] dark:hover:bg-[#1E4073] dark:text-[#8BC4FF] border-[#0B6EFD]/25';
                  }

                  return (
                    <button
                      key={cell.dateStr}
                      type="button"
                      onClick={() => onOpenDate(cell.dateStr)}
                      title={`${formatNiceDate(cell.dateStr, lang)} — ${done}/${blocksPerDay} (${pct}%)`}
                      className={`relative aspect-square rounded-xl border flex flex-col items-center justify-center transition-colors cursor-pointer ${tileStyle}`}
                    >
                      <span className="font-mono text-xs sm:text-sm font-bold tabular-nums leading-tight">
                        {cell.label}
                      </span>
                      {pct === 100 ? (
                        <Check className="w-3 h-3 mt-0.5 stroke-[2.75]" />
                      ) : pct > 0 ? (
                        <span className="font-mono text-[9px] font-bold tabular-nums leading-none mt-0.5">
                          {pct}%
                        </span>
                      ) : null}
                      {isToday && !isSelected && (
                        <span
                          aria-label="Today"
                          className="absolute bottom-1 w-1.5 h-1.5 rounded-full bg-[#0B6EFD] dark:bg-[#60A5FA]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
