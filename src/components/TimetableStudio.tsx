import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  CATEGORIES,
  DEFAULT_BLOCK_MAP,
  DEFAULT_CATEGORY_NAMES,
  formatDuration,
  getDurationMinutes,
} from '../data/schedule';
import {
  UI_TEXT,
  getLocalizedBlockText,
  getLocalizedCategoryName,
  getLocalizedCommuteIdea,
} from '../i18n/translations';
import type {
  BaseBlock,
  CategoryKey,
  CommuteIdea,
  Language,
  TimetableStore,
} from '../types/timetable';

interface TimetableStudioProps {
  store: TimetableStore;
  lang: Language;
  onUpdatePlanMeta: (patch: {
    planTitle: string;
    planSubtitle: string;
    startDate: string;
    endDate: string;
    categoryNames: Record<CategoryKey, string>;
  }) => void;
  onOpenNewBlock: () => void;
  onEditMasterBlock: (block: BaseBlock) => void;
  onDeleteMasterBlock: (blockId: string) => void;
  onMoveBlock: (index: number, direction: -1 | 1) => void;
  onSortBlocksByTime: () => void;
  onResetMasterTemplate: () => void;
  onAddCommuteIdea: (idea: Omit<CommuteIdea, 'id' | 'isCustom'>) => void;
  onDeleteCommuteIdea: (ideaId: string) => void;
}

export const TimetableStudio: React.FC<TimetableStudioProps> = ({
  store,
  lang,
  onUpdatePlanMeta,
  onOpenNewBlock,
  onEditMasterBlock,
  onDeleteMasterBlock,
  onMoveBlock,
  onSortBlocksByTime,
  onResetMasterTemplate,
  onAddCommuteIdea,
  onDeleteCommuteIdea,
}) => {
  const t = UI_TEXT[lang].studio;
  const [planTitle, setPlanTitle] = useState(store.planTitle);
  const [planSubtitle, setPlanSubtitle] = useState(store.planSubtitle);
  const [startDate, setStartDate] = useState(store.startDate);
  const [endDate, setEndDate] = useState(store.endDate);
  const [categoryNames, setCategoryNames] = useState<Record<CategoryKey, string>>({
    ...DEFAULT_CATEGORY_NAMES,
    ...store.categoryNames,
  });

  const [ideaTitle, setIdeaTitle] = useState('');
  const [ideaFormat, setIdeaFormat] = useState<CommuteIdea['format']>('Podcast');
  const [ideaDesc, setIdeaDesc] = useState('');
  const [ideaDuration] = useState('60 min');

  const handleSaveMeta = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdatePlanMeta({
      planTitle: planTitle.trim() || 'Takt Timetable',
      planSubtitle: planSubtitle.trim(),
      startDate,
      endDate,
      categoryNames,
    });
  };

  const handleAddIdeaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaTitle.trim()) return;
    onAddCommuteIdea({
      title: ideaTitle.trim(),
      format: ideaFormat,
      desc: ideaDesc.trim() || (lang === 'de' ? 'Eigene Pendel-Aktivität.' : 'Custom commute immersion activity.'),
      durationHint: ideaDuration,
    });
    setIdeaTitle('');
    setIdeaDesc('');
  };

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

        <button
          type="button"
          onClick={onOpenNewBlock}
          className="min-h-[44px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 shadow-xs"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>{t.addNewBlock}</span>
        </button>
      </div>

      {/* Plan Identity & Category Names Form */}
      <form onSubmit={handleSaveMeta} className="surface-panel rounded-3xl p-5 sm:p-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#0F2656]/8 dark:border-white/8">
          <div>
            <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">{t.metaTitle}</h2>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">{t.metaDesc}</p>
          </div>
          <button
            type="submit"
            className="min-h-[42px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>{t.saveMeta}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="studio-plan-title"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.timetableName}
            </label>
            <input
              id="studio-plan-title"
              type="text"
              maxLength={100}
              required
              value={planTitle}
              onChange={(e) => setPlanTitle(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>

          <div>
            <label
              htmlFor="studio-plan-subtitle"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.goalMotto}
            </label>
            <input
              id="studio-plan-subtitle"
              type="text"
              maxLength={160}
              value={planSubtitle}
              onChange={(e) => setPlanSubtitle(e.target.value)}
              placeholder={t.goalPlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>

          <div>
            <label
              htmlFor="studio-start-date"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.startDate}
            </label>
            <input
              id="studio-start-date"
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono tabular-nums bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>

          <div>
            <label
              htmlFor="studio-end-date"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.endDate}
            </label>
            <input
              id="studio-end-date"
              type="date"
              required
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono tabular-nums bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>
        </div>

        <div className="pt-4 border-t border-[#0F2656]/8 dark:border-white/8">
          <h3 className="text-xs font-bold text-[#3B4B66] dark:text-[#B5C4DD] mb-3">
            {t.categoryNames}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => {
              const cat = CATEGORIES[key];
              return (
                <div key={key} className="flex items-center gap-2.5">
                  <span className={`w-3 h-3 rounded-full shrink-0 ${cat.dotColor}`} />
                  <input
                    type="text"
                    maxLength={40}
                    aria-label={cat.defaultLabel}
                    value={categoryNames[key]}
                    onChange={(e) =>
                      setCategoryNames((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-full min-h-[40px] px-3 rounded-xl text-xs bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
                  />
                </div>
              );
            })}
          </div>
        </div>
      </form>

      {/* Master Daily Timetable Blocks List */}
      <section className="surface-panel rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#0F2656]/8 dark:border-white/8 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.masterBlocksTitle(store.blocks.length)}
            </h2>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">
              {t.masterBlocksDesc}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onSortBlocksByTime}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/6 dark:hover:bg-white/10 text-[#0B6EFD] dark:text-[#7CC4FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowUpDown className="w-3.5 h-3.5" />
              <span>{t.sortByTime}</span>
            </button>
            <button
              type="button"
              onClick={onResetMasterTemplate}
              className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#52627E] hover:text-[#EF4747] dark:text-[#96A5C2] dark:hover:text-[#FF7A7A] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.resetDefaults}</span>
            </button>
          </div>
        </div>

        <div className="divide-y divide-[#0F2656]/7 dark:divide-white/6">
          {store.blocks.map((block, idx) => {
            const cat = CATEGORIES[block.category] || CATEGORIES.german;
            const catLabel = getLocalizedCategoryName(
              block.category,
              store.categoryNames[block.category],
              cat.defaultLabel,
              lang
            );
            const dur = getDurationMinutes(block.start, block.end);
            const defB = DEFAULT_BLOCK_MAP[block.id];
            const loc = getLocalizedBlockText(
              block.id,
              block.title,
              block.desc,
              defB?.title,
              defB?.desc,
              lang
            );

            return (
              <div
                key={block.id}
                className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-3 hover:bg-[#F3F7FE] dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className={`w-3 h-3 rounded-full shrink-0 ${cat.dotColor}`} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#52627E] dark:text-[#96A5C2]">
                      <span className="font-mono font-bold tabular-nums text-[#0F1B33] dark:text-[#F1F5FF]">
                        {block.start} – {block.end}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDuration(dur, lang)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={`font-semibold ${cat.textColor}`}>{catLabel}</span>
                    </div>
                    <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF] truncate mt-0.5">
                      {loc.title}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => onMoveBlock(idx, -1)}
                    aria-label="Move up"
                    className="min-w-[38px] min-h-[38px] rounded-xl text-[#52627E] hover:text-[#0F1B33] dark:text-[#96A5C2] dark:hover:text-white hover:bg-[#E7F0FD] dark:hover:bg-white/8 flex items-center justify-center disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === store.blocks.length - 1}
                    onClick={() => onMoveBlock(idx, 1)}
                    aria-label="Move down"
                    className="min-w-[38px] min-h-[38px] rounded-xl text-[#52627E] hover:text-[#0F1B33] dark:text-[#96A5C2] dark:hover:text-white hover:bg-[#E7F0FD] dark:hover:bg-white/8 flex items-center justify-center disabled:opacity-25 cursor-pointer disabled:cursor-not-allowed transition-colors"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onEditMasterBlock(block)}
                    aria-label={`Edit ${loc.title}`}
                    className="min-w-[38px] min-h-[38px] rounded-xl text-[#52627E] hover:text-[#0B6EFD] dark:text-[#96A5C2] dark:hover:text-[#7CC4FF] hover:bg-[#E7F0FD] dark:hover:bg-white/8 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteMasterBlock(block.id)}
                    aria-label={`Delete ${loc.title}`}
                    className="min-w-[38px] min-h-[38px] rounded-xl text-[#52627E] hover:text-[#EF4747] dark:text-[#96A5C2] dark:hover:text-[#FF7A7A] hover:bg-[#FEECEC] dark:hover:bg-white/8 flex items-center justify-center cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom Commute Immersion Ideas */}
      <section className="surface-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div>
          <h2 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
            {t.customCommuteTitle}
          </h2>
          <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">
            {t.customCommuteDesc}
          </p>
        </div>

        <form onSubmit={handleAddIdeaSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <input
            type="text"
            required
            maxLength={120}
            value={ideaTitle}
            onChange={(e) => setIdeaTitle(e.target.value)}
            placeholder={t.ideaTitlePlaceholder}
            className="sm:col-span-5 min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
          />
          <select
            value={ideaFormat}
            onChange={(e) => setIdeaFormat(e.target.value as CommuteIdea['format'])}
            className="sm:col-span-2 min-h-[44px] px-3 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
          >
            <option value="Podcast">Podcast</option>
            <option value="Film & Series">{lang === 'de' ? 'Film & Serie' : 'Film & Series'}</option>
            <option value="Reading">{lang === 'de' ? 'Lesen' : 'Reading'}</option>
            <option value="Audio & News">{lang === 'de' ? 'Audio & News' : 'Audio & News'}</option>
            <option value="Active Recall">{lang === 'de' ? 'Aktiver Abruf' : 'Active Recall'}</option>
          </select>
          <input
            type="text"
            maxLength={240}
            value={ideaDesc}
            onChange={(e) => setIdeaDesc(e.target.value)}
            placeholder={t.ideaDescPlaceholder}
            className="sm:col-span-3 min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
          />
          <button
            type="submit"
            className="sm:col-span-2 min-h-[44px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
          >
            {t.addIdea}
          </button>
        </form>

        {store.customCommuteIdeas.length > 0 && (
          <div className="divide-y divide-[#0F2656]/7 dark:divide-white/6 pt-2">
            {store.customCommuteIdeas.map((idea) => {
              const loc = getLocalizedCommuteIdea(idea, lang);
              return (
                <div key={idea.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#A8530E] dark:text-[#FBC483]">
                      {loc.formatLabel} · {idea.durationHint}
                    </p>
                    <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF] truncate">
                      {loc.title}
                    </p>
                    <p className="text-xs text-[#52627E] dark:text-[#96A5C2] truncate">
                      {loc.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteCommuteIdea(idea.id)}
                    aria-label={`Remove ${loc.title}`}
                    className="min-w-[40px] min-h-[40px] rounded-xl text-[#52627E] hover:text-[#EF4747] dark:text-[#96A5C2] dark:hover:text-[#FF7A7A] flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
