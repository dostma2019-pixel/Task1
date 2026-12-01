import React, { useMemo, useState } from 'react';
import { ArrowUpRight, BookMarked, CheckCircle2, Cloud, Search } from 'lucide-react';
import { CATEGORIES, formatDuration, formatNiceDate } from '../data/schedule';
import { UI_TEXT, getLocalizedCategoryName } from '../i18n/translations';
import type { CategoryKey, HistoryEntryRecord, Language, TimetableStore } from '../types/timetable';

interface HistoryArchiveProps {
  store: TimetableStore;
  lang: Language;
  cloudConnected: boolean;
  userEmail: string | null;
  onSignInCloud: () => void;
  onOpenDate: (dateStr: string) => void;
}

export const HistoryArchive: React.FC<HistoryArchiveProps> = ({
  store,
  lang,
  cloudConnected,
  userEmail,
  onSignInCloud,
  onOpenDate,
}) => {
  const t = UI_TEXT[lang].history;
  const [queryText, setQueryText] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | CategoryKey>('all');

  const allEntries = useMemo(() => {
    return Object.values(store.history || {}).sort((a, b) => {
      if (a.dateStr !== b.dateStr) return b.dateStr.localeCompare(a.dateStr);
      return b.startTime.localeCompare(a.startTime);
    });
  }, [store.history]);

  const filteredEntries = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (catFilter !== 'all' && entry.category !== catFilter) return false;
      if (!q) return true;
      const dayRef = (store.days[entry.dateStr]?.dayReflection || '').toLowerCase();
      return (
        entry.blockTitle.toLowerCase().includes(q) ||
        entry.note.toLowerCase().includes(q) ||
        entry.dateStr.includes(q) ||
        dayRef.includes(q)
      );
    });
  }, [allEntries, catFilter, queryText, store.days]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, HistoryEntryRecord[]>();
    filteredEntries.forEach((entry) => {
      const list = map.get(entry.dateStr) || [];
      list.push(entry);
      map.set(entry.dateStr, list);
    });
    Object.entries(store.days).forEach(([dateStr, rec]) => {
      if (rec.dayReflection && rec.dayReflection.trim() && !map.has(dateStr)) {
        const q = queryText.trim().toLowerCase();
        if (catFilter === 'all' && (!q || rec.dayReflection.toLowerCase().includes(q))) {
          map.set(dateStr, []);
        }
      }
    });

    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredEntries, store.days, queryText, catFilter]);

  const totalHoursArchived = useMemo(
    () => allEntries.reduce((acc, e) => acc + e.durationMins, 0) / 60,
    [allEntries]
  );

  const totalNotesCount = useMemo(
    () =>
      allEntries.filter((e) => e.note && e.note.trim().length > 0).length +
      Object.values(store.days).filter((d) => d.dayReflection && d.dayReflection.trim().length > 0)
        .length,
    [allEntries, store.days]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA]">{t.kicker}</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] mt-1">
            {t.title}
          </h1>
          <p className="text-sm text-[#52627E] dark:text-[#96A5C2] mt-1">{t.subtitle}</p>
        </div>

        {cloudConnected ? (
          <div className="text-xs text-[#52627E] dark:text-[#96A5C2] inline-flex items-center gap-2 shrink-0">
            <Cloud className="w-4 h-4 text-[#12997A] dark:text-[#3FD6B0]" />
            <span>
              {t.syncedTo} {userEmail}
            </span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onSignInCloud}
            className="min-h-[44px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
          >
            <Cloud className="w-4 h-4" />
            <span>{t.signInCta}</span>
          </button>
        )}
      </div>

      {/* Summary Strip */}
      <section className="grid grid-cols-3 gap-3 sm:gap-4">
        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">
            {t.sessionsArchived}
          </p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold tabular-nums text-[#0F1B33] dark:text-[#F1F5FF]">
            {allEntries.length}
          </p>
        </div>
        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">
            {t.hoursPreserved}
          </p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold tabular-nums text-[#0B6EFD] dark:text-[#60A5FA]">
            {totalHoursArchived.toFixed(1)}h
          </p>
        </div>
        <div className="surface-panel rounded-2xl p-4 sm:p-5">
          <p className="text-xs font-medium text-[#52627E] dark:text-[#96A5C2]">
            {t.notesReflections}
          </p>
          <p className="mt-1.5 text-2xl sm:text-3xl font-bold tabular-nums text-[#0F1B33] dark:text-[#F1F5FF]">
            {totalNotesCount}
          </p>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7B8CA6] dark:text-[#6E80A0] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full min-h-[44px] pl-10 pr-4 rounded-xl text-sm bg-white dark:bg-[#131D31] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
          />
        </div>

        <select
          aria-label={t.allCategories}
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value as 'all' | CategoryKey)}
          className="min-h-[44px] px-3.5 rounded-xl text-sm bg-white dark:bg-[#131D31] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
        >
          <option value="all">{t.allCategories}</option>
          {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => (
            <option key={key} value={key}>
              {getLocalizedCategoryName(
                key,
                store.categoryNames[key],
                CATEGORIES[key].defaultLabel,
                lang
              )}
            </option>
          ))}
        </select>
      </div>

      {/* Chronological Archive Feed */}
      {groupedByDate.length === 0 ? (
        <section className="surface-panel rounded-3xl p-10 sm:p-14 text-center space-y-3">
          <BookMarked className="w-8 h-8 mx-auto text-[#0B6EFD] dark:text-[#60A5FA]" />
          <h2 className="text-xl font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
            {allEntries.length === 0 ? t.emptyTitle : t.emptySearchTitle}
          </h2>
          <p className="text-sm text-[#52627E] dark:text-[#96A5C2] max-w-md mx-auto leading-relaxed">
            {allEntries.length === 0 ? t.emptyDesc : t.emptySearchDesc}
          </p>
        </section>
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateStr, entries]) => {
            const totalMins = entries.reduce((acc, e) => acc + e.durationMins, 0);
            const reflection = store.days[dateStr]?.dayReflection || '';

            return (
              <section key={dateStr} className="surface-panel rounded-3xl overflow-hidden">
                <div className="px-5 sm:px-6 py-4 border-b border-[#0F2656]/8 dark:border-white/8 flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                      {formatNiceDate(dateStr, lang)}
                    </h3>
                    <p className="text-xs text-[#52627E] dark:text-[#96A5C2] tabular-nums mt-0.5">
                      {t.completedLogged(entries.length, (totalMins / 60).toFixed(1))}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenDate(dateStr)}
                    className="min-h-[38px] px-3 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/6 dark:hover:bg-white/10 text-[#0B6EFD] dark:text-[#7CC4FF] inline-flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{t.openDay}</span>
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                {reflection && (
                  <div className="px-5 sm:px-6 py-3.5 bg-[#F2F7FF] dark:bg-[#14233F] border-b border-[#0F2656]/7 dark:border-white/7">
                    <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#7CC4FF] mb-1">
                      {t.dailyReflection}
                    </p>
                    <p className="text-sm text-[#1E2E4A] dark:text-[#D9E4F7] leading-relaxed whitespace-pre-wrap">
                      {reflection}
                    </p>
                  </div>
                )}

                {entries.length > 0 && (
                  <div className="divide-y divide-[#0F2656]/7 dark:divide-white/6">
                    {entries.map((item) => {
                      const cat = CATEGORIES[item.category] || CATEGORIES.german;
                      const catName = getLocalizedCategoryName(
                        item.category,
                        store.categoryNames[item.category],
                        cat.defaultLabel,
                        lang
                      );
                      return (
                        <div
                          key={item.id}
                          className="px-5 sm:px-6 py-3.5 flex items-start gap-3.5"
                        >
                          <CheckCircle2 className="w-4 h-4 mt-1 shrink-0 text-[#12997A] dark:text-[#3FD6B0]" />
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#52627E] dark:text-[#96A5C2]">
                              <span className="font-mono tabular-nums font-semibold text-[#0F1B33] dark:text-[#F1F5FF]">
                                {item.startTime} – {item.endTime}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {formatDuration(item.durationMins, lang)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className={`font-semibold ${cat.textColor}`}>{catName}</span>
                            </div>
                            <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF] mt-0.5">
                              {item.blockTitle}
                            </p>
                            {item.note && (
                              <p className="mt-1 text-xs text-[#4A5A75] dark:text-[#A8B7D1] leading-relaxed whitespace-pre-wrap">
                                {item.note}
                              </p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
};
