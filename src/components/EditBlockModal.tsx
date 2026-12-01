import React, { useEffect, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { CATEGORIES, formatNiceDate } from '../data/schedule';
import { UI_TEXT, getLocalizedCategoryName } from '../i18n/translations';
import type { BaseBlock, CategoryKey, Language, ResolvedBlock } from '../types/timetable';

export interface EditModalTarget {
  mode: 'create' | 'edit-day' | 'edit-master';
  block?: ResolvedBlock | BaseBlock;
}

interface EditBlockModalProps {
  target: EditModalTarget | null;
  lang: Language;
  dateStr: string;
  categoryNames: Record<CategoryKey, string>;
  onClose: () => void;
  onSave: (
    payload: {
      id?: string;
      title: string;
      desc: string;
      category: CategoryKey;
      start: string;
      end: string;
      note: string;
      isCommute: boolean;
    },
    scope: 'day' | 'master'
  ) => void;
  onDelete: (blockId: string, scope: 'day' | 'master') => void;
}

export const EditBlockModal: React.FC<EditBlockModalProps> = ({
  target,
  lang,
  dateStr,
  categoryNames,
  onClose,
  onSave,
  onDelete,
}) => {
  const t = UI_TEXT[lang].editModal;
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<CategoryKey>('german');
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [note, setNote] = useState('');
  const [isCommute, setIsCommute] = useState(false);
  const [scope, setScope] = useState<'day' | 'master'>('master');

  useEffect(() => {
    if (!target) return;
    if (target.mode === 'create') {
      setTitle('');
      setDesc('');
      setCategory('german');
      setStart('17:00');
      setEnd('18:00');
      setNote('');
      setIsCommute(false);
      setScope('master');
    } else if (target.block) {
      setTitle(target.block.title);
      setDesc(target.block.desc || '');
      setCategory(target.block.category);
      setStart(target.block.start);
      setEnd(target.block.end);
      setNote('note' in target.block ? target.block.note || '' : '');
      setIsCommute(Boolean(target.block.isCommute));
      setScope(target.mode === 'edit-master' ? 'master' : 'day');
    }
  }, [target]);

  if (!target) return null;

  const isCreate = target.mode === 'create';

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onSave(
      {
        id: target.block?.id,
        title: title.trim(),
        desc: desc.trim(),
        category,
        start,
        end,
        note: note.trim(),
        isCommute: isCommute || category === 'commute',
      },
      scope
    );
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A1326]/65 backdrop-blur-xs p-0 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-lg max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl surface-panel shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1 bg-[#CFD9EA] dark:bg-white/20 rounded-full mx-auto mt-3 sm:hidden" />

        <div className="px-6 py-4 border-b border-[#0F2656]/8 dark:border-white/8 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {isCreate ? t.addTitle : t.editTitle}
            </h3>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] truncate">
              {scope === 'master'
                ? t.scopeMasterDesc
                : `${formatNiceDate(dateStr, lang)} · ${t.scopeDayDesc}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.cancel}
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center text-[#52627E] hover:text-[#0F1B33] dark:text-[#96A5C2] dark:hover:text-white hover:bg-[#EFF5FF] dark:hover:bg-white/8 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {/* Scope Selector */}
          <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EFF4FC] dark:bg-[#0B1222] border border-[#0F2656]/8 dark:border-white/8">
            <button
              type="button"
              onClick={() => setScope('day')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === 'day'
                  ? 'bg-[#0B6EFD] text-white shadow-xs'
                  : 'text-[#52627E] dark:text-[#96A5C2]'
              }`}
            >
              {t.thisDayOnly}
            </button>
            <button
              type="button"
              onClick={() => setScope('master')}
              className={`min-h-[38px] rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                scope === 'master'
                  ? 'bg-[#0B6EFD] text-white shadow-xs'
                  : 'text-[#52627E] dark:text-[#96A5C2]'
              }`}
            >
              {t.all4Months}
            </button>
          </div>

          <div>
            <label
              htmlFor="edit-block-title"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.blockName}
            </label>
            <input
              id="edit-block-title"
              type="text"
              required
              maxLength={120}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={t.blockNamePlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="edit-block-start"
                className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
              >
                {t.startTime}
              </label>
              <input
                id="edit-block-start"
                type="time"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono tabular-nums bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
              />
            </div>
            <div>
              <label
                htmlFor="edit-block-end"
                className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
              >
                {t.endTime}
              </label>
              <input
                id="edit-block-end"
                type="time"
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm font-mono tabular-nums bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-block-category"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.category}
            </label>
            <select
              id="edit-block-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as CategoryKey)}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            >
              {(Object.keys(CATEGORIES) as CategoryKey[]).map((key) => (
                <option key={key} value={key}>
                  {getLocalizedCategoryName(
                    key,
                    categoryNames[key],
                    CATEGORIES[key].defaultLabel,
                    lang
                  )}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="edit-block-desc"
              className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
            >
              {t.descLabel}
            </label>
            <input
              id="edit-block-desc"
              type="text"
              maxLength={240}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder={t.descPlaceholder}
              className="w-full min-h-[44px] px-3.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD]"
            />
          </div>

          {!isCreate && (
            <div>
              <label
                htmlFor="edit-block-note"
                className="block text-xs font-semibold text-[#3B4B66] dark:text-[#B5C4DD] mb-1.5"
              >
                {t.noteLabel}
              </label>
              <textarea
                id="edit-block-note"
                rows={3}
                maxLength={1000}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder={t.notePlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl text-sm bg-[#F3F7FE] dark:bg-[#0B1222] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] focus:outline-none focus:ring-2 focus:ring-[#0B6EFD] resize-none"
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-3 border-t border-[#0F2656]/8 dark:border-white/8">
            {!isCreate && target.block ? (
              <button
                type="button"
                onClick={() => {
                  onDelete(target.block!.id, scope);
                  onClose();
                }}
                className="min-h-[42px] px-2.5 rounded-xl text-xs font-semibold text-[#EF4747] dark:text-[#FF7A7A] hover:bg-[#FEECEC] dark:hover:bg-[#3A171C] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>{scope === 'master' ? t.deleteBlock : t.removeToday}</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-white/6 dark:hover:bg-white/10 text-[#0F1B33] dark:text-[#F1F5FF] transition-colors cursor-pointer"
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold bg-[#0B6EFD] hover:bg-[#095AD4] text-white transition-colors cursor-pointer shadow-xs"
              >
                {isCreate ? t.addBlock : t.saveChanges}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
