import React, { useRef } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import { CATEGORIES } from '../data/schedule';
import { UI_TEXT, getLocalizedCategoryName } from '../i18n/translations';
import type { CategoryKey, Language } from '../types/timetable';

export interface GlobalStats {
  totalDays: number;
  totalBlocksCompleted: number;
  totalPossibleBlocks: number;
  totalHoursLogged: number;
  perfectDays: number;
  streak: number;
  selectedDayNumber: number;
  categoryStats: Record<
    CategoryKey,
    { completedMins: number; totalTargetMins: number; completedBlocks: number }
  >;
  monthBuckets: Array<{
    key: string;
    label: string;
    totalBlocks: number;
    doneBlocks: number;
  }>;
  dayCompletionMap: Record<string, number>;
}

interface AnalyticsViewProps {
  lang: Language;
  stats: GlobalStats;
  categoryNames: Record<CategoryKey, string>;
  startDate: string;
  endDate: string;
  onExportJson: () => void;
  onImportJson: (file: File) => void;
  onResetAll: () => void;
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  lang,
  stats,
  categoryNames,
  startDate,
  endDate,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const t = UI_TEXT[lang].analytics;
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const overallPct =
    stats.totalPossibleBlocks > 0
      ? ((stats.totalBlocksCompleted / stats.totalPossibleBlocks) * 100).toFixed(1)
      : '0.0';
  const journeyPct =
    stats.totalDays > 0 ? ((stats.selectedDayNumber / stats.totalDays) * 100).toFixed(1) : '0.0';

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA]">{t.kicker}</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] mt-1">
          {t.title}
        </h1>
        <p className="text-sm text-[#52627E] dark:text-[#96A5C2] mt-1">
          {t.subtitle(stats.totalDays)}
        </p>
      </div>

      {/* 4-Column KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">{t.currentStreak}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] tabular-nums">
            {stats.streak} {t.dayWord(stats.streak)}
          </p>
          <p className="mt-1 text-xs text-[#7B8CA6] dark:text-[#6E80A0] tabular-nums">
            {t.perfectDays(stats.perfectDays)}
          </p>
        </div>

        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">
            {t.blocksCompleted}
          </p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] tabular-nums">
            {stats.totalBlocksCompleted.toLocaleString()}
          </p>
          <p className="mt-1 text-xs text-[#7B8CA6] dark:text-[#6E80A0] tabular-nums">
            {t.ofScheduled(stats.totalPossibleBlocks.toLocaleString())}
          </p>
        </div>

        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">{t.hoursLogged}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0B6EFD] dark:text-[#60A5FA] tabular-nums">
            {stats.totalHoursLogged.toFixed(1)}h
          </p>
          <p className="mt-1 text-xs text-[#7B8CA6] dark:text-[#6E80A0]">{t.acrossAll}</p>
        </div>

        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">{t.cyclePosition}</p>
          <p className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] tabular-nums">
            {t.dayNum(stats.selectedDayNumber)}
          </p>
          <p className="mt-1 text-xs text-[#7B8CA6] dark:text-[#6E80A0] tabular-nums">
            {t.ofDaysPct(stats.totalDays, journeyPct)}
          </p>
        </div>
      </section>

      {/* Overall Completion Bar */}
      <section className="surface-royal-hero rounded-3xl p-5 sm:p-6 text-white">
        <div className="flex items-baseline justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-white">{t.overallTitle}</h2>
            <p className="text-xs text-white/80 mt-0.5 font-mono tabular-nums">
              {startDate} → {endDate} · {stats.totalPossibleBlocks.toLocaleString()} {t.blocksWord}
            </p>
          </div>
          <span className="font-mono text-xl font-bold text-white tabular-nums">{overallPct}%</span>
        </div>
        <div className="mt-3.5 w-full h-2.5 rounded-full bg-white/22 overflow-hidden">
          <div
            className="h-full rounded-full bg-white transition-all duration-300"
            style={{ width: `${overallPct}%` }}
          />
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 surface-panel rounded-3xl p-5 sm:p-6">
          <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
            {t.hoursByCatTitle}
          </h2>
          <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5 mb-5">
            {t.hoursByCatDesc}
          </p>

          <div className="space-y-4">
            {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => {
              const cat = CATEGORIES[key];
              const st = stats.categoryStats[key];
              const doneHrs = (st.completedMins / 60).toFixed(1);
              const targetHrs = (st.totalTargetMins / 60).toFixed(0);
              const pct =
                st.totalTargetMins > 0
                  ? Math.min(100, (st.completedMins / st.totalTargetMins) * 100)
                  : 0;

              return (
                <div key={key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 font-semibold text-[#0F1B33] dark:text-[#F1F5FF]">
                      <span className={`w-2.5 h-2.5 rounded-full ${cat.dotColor}`} />
                      <span>
                        {getLocalizedCategoryName(
                          key,
                          categoryNames[key],
                          cat.defaultLabel,
                          lang
                        )}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[#52627E] dark:text-[#96A5C2]">
                      <span className="font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                        {doneHrs}h
                      </span>{' '}
                      / {targetHrs}h
                    </div>
                  </div>
                  <div className="w-full h-2 rounded-full bg-[#EDF3FC] dark:bg-white/[0.08] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${cat.barColor} transition-all duration-300`}
                      style={{ width: `${pct.toFixed(1)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <div className="lg:col-span-5 space-y-5">
          <section className="surface-panel rounded-3xl p-5 sm:p-6">
            <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.monthlyTitle}
            </h2>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5 mb-4">
              {t.monthlyDesc}
            </p>
            <div className="space-y-3.5">
              {stats.monthBuckets.map((m) => {
                const pct =
                  m.totalBlocks > 0 ? Math.round((m.doneBlocks / m.totalBlocks) * 100) : 0;
                return (
                  <div key={m.key} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F1B33] dark:text-[#F1F5FF]">
                        {m.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#52627E] dark:text-[#96A5C2]">
                        <strong className="text-[#0F1B33] dark:text-[#F1F5FF]">{pct}%</strong> (
                        {m.doneBlocks}/{m.totalBlocks})
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-[#EDF3FC] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#12997A] dark:bg-[#3FD6B0] transition-all duration-300"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="surface-panel rounded-3xl p-5 sm:p-6">
            <h2 className="text-base font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.backupTitle}
            </h2>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-1 mb-4">{t.backupDesc}</p>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onExportJson}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#0B6EFD] dark:text-[#7CC4FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t.exportJson}</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/[0.06] dark:hover:bg-white/[0.11] text-[#0B6EFD] dark:text-[#7CC4FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>{t.importJson}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportJson(file);
                  e.target.value = '';
                }}
              />

              <button
                type="button"
                onClick={onResetAll}
                className="min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold text-[#EF4747] dark:text-[#FF7A7A] hover:bg-[#FEECEC] dark:hover:bg-[#3A171C] inline-flex items-center gap-1.5 transition-colors cursor-pointer ml-auto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{t.resetAll}</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
};
