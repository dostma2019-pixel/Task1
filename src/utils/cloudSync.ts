import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../firebase';
import { DEFAULT_CATEGORY_NAMES, DEFAULT_STORE } from '../data/schedule';
import type {
  CategoryKey,
  DayRecord,
  HistoryEntryRecord,
  TimetableStore,
} from '../types/timetable';

function clampStr(val: string | undefined | null, max: number): string {
  return String(val ?? '').slice(0, max);
}

function ensureHHMM(val: string | undefined): string {
  const s = String(val || '07:00').trim();
  return /^\d{2}:\d{2}$/.test(s) ? s : '07:00';
}

function ensureDateStr(val: string | undefined, fallback: string): string {
  const s = String(val || fallback).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : fallback;
}

export async function savePlanSettingsToCloud(
  userId: string,
  store: TimetableStore
): Promise<void> {
  const path = `users/${userId}/settings/plan`;
  const ref = doc(db, 'users', userId, 'settings', 'plan');

  const safeBlocks = (store.blocks || []).slice(0, 30).map((b) => ({
    id: clampStr(b.id, 64),
    start: ensureHHMM(b.start),
    end: ensureHHMM(b.end),
    title: clampStr(b.title || 'Study Block', 120),
    desc: clampStr(b.desc, 240),
    category: b.category,
    isCommute: Boolean(b.isCommute),
  }));

  const safeCommute = (store.customCommuteIdeas || []).slice(0, 30).map((c) => ({
    id: clampStr(c.id, 64),
    title: clampStr(c.title, 120),
    format: c.format,
    desc: clampStr(c.desc, 240),
    durationHint: clampStr(c.durationHint, 32),
    isCustom: true,
  }));

  const safeCategoryNames: Record<string, string> = {};
  (Object.keys(DEFAULT_CATEGORY_NAMES) as CategoryKey[]).forEach((k) => {
    safeCategoryNames[k] = clampStr(
      store.categoryNames?.[k] || DEFAULT_CATEGORY_NAMES[k],
      40
    );
  });

  const payloadFields = {
    planTitle: clampStr(store.planTitle || DEFAULT_STORE.planTitle, 100) || 'Takt Timetable',
    planSubtitle: clampStr(store.planSubtitle, 160),
    startDate: ensureDateStr(store.startDate, DEFAULT_STORE.startDate),
    endDate: ensureDateStr(store.endDate, DEFAULT_STORE.endDate),
    wakePreset: store.wakePreset === '07:30' ? '07:30' : '07:00',
    categoryNames: safeCategoryNames,
    blocks: safeBlocks,
    customCommuteIdeas: safeCommute,
    alarms: {
      masterEnabled: Boolean(store.alarms.masterEnabled),
      startAlarmsEnabled: Boolean(store.alarms.startAlarmsEnabled),
      endAlarmsEnabled: Boolean(store.alarms.endAlarmsEnabled),
      preWarningMinutes: store.alarms.preWarningMinutes === 5 ? 5 : 0,
      soundProfile: store.alarms.soundProfile || 'marimba',
      vibrateEnabled: Boolean(store.alarms.vibrateEnabled),
      keepAwakeEnabled: Boolean(store.alarms.keepAwakeEnabled),
      mutedBlockIds: store.alarms.mutedBlockIds || {},
    },
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, payloadFields);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        ...payloadFields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveDayProgressToCloud(
  userId: string,
  dateStr: string,
  dayRec: DayRecord,
  totalCount: number,
  loggedMinutes: number
): Promise<void> {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
  const path = `users/${userId}/days/${dateStr}`;
  const ref = doc(db, 'users', userId, 'days', dateStr);

  const completedIds = Object.entries(dayRec.completed || {})
    .filter(([, done]) => Boolean(done))
    .map(([id]) => clampStr(id, 64))
    .slice(0, 40);

  const blockNotes: Record<string, string> = {};
  const dayOverrides: Record<string, Record<string, string>> = {};

  Object.entries(dayRec.custom || {})
    .slice(0, 40)
    .forEach(([blockId, ov]) => {
      if (!ov) return;
      if (ov.note) {
        blockNotes[blockId] = clampStr(ov.note, 1000);
      }
      const cleanOv: Record<string, string> = {};
      if (ov.title) cleanOv.title = clampStr(ov.title, 120);
      if (ov.desc !== undefined) cleanOv.desc = clampStr(ov.desc, 240);
      if (ov.category) cleanOv.category = ov.category;
      if (ov.start) cleanOv.start = ensureHHMM(ov.start);
      if (ov.end) cleanOv.end = ensureHHMM(ov.end);
      if (Object.keys(cleanOv).length > 0) {
        dayOverrides[blockId] = cleanOv;
      }
    });

  const safeExtraBlocks = (dayRec.extraBlocks || []).slice(0, 15).map((b) => ({
    id: clampStr(b.id, 64),
    start: ensureHHMM(b.start),
    end: ensureHHMM(b.end),
    title: clampStr(b.title || 'Custom Block', 120),
    desc: clampStr(b.desc, 240),
    category: b.category,
  }));

  const safeHiddenIds = (dayRec.hiddenBlockIds || [])
    .map((id) => clampStr(id, 64))
    .slice(0, 30);

  const fields = {
    completedIds,
    completedCount: Math.min(40, Math.max(0, completedIds.length)),
    totalCount: Math.min(40, Math.max(0, totalCount)),
    loggedMinutes: Math.min(1440, Math.max(0, Math.round(loggedMinutes))),
    commuteIdeaId: clampStr(dayRec.commuteIdeaId || '', 64),
    dayReflection: clampStr(dayRec.dayReflection || '', 1000),
    blockNotes,
    dayOverrides,
    dayExtraBlocks: safeExtraBlocks,
    dayHiddenBlockIds: safeHiddenIds,
    updatedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        dateStr,
        ...fields,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function upsertHistoryEntryToCloud(
  userId: string,
  entry: HistoryEntryRecord
): Promise<void> {
  const safeId = entry.id.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${userId}/history/${safeId}`;
  const ref = doc(db, 'users', userId, 'history', safeId);

  const fields = {
    blockTitle: clampStr(entry.blockTitle || 'Task', 120),
    category: clampStr(entry.category, 32),
    startTime: ensureHHMM(entry.startTime),
    endTime: ensureHHMM(entry.endTime),
    durationMins: Math.min(720, Math.max(1, Math.round(entry.durationMins))),
    note: clampStr(entry.note, 1000),
    completedAt: serverTimestamp(),
  };

  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, fields);
    } else {
      await setDoc(ref, {
        ownerId: userId,
        dateStr: ensureDateStr(entry.dateStr, DEFAULT_STORE.startDate),
        blockId: clampStr(entry.blockId.replace(/[^a-zA-Z0-9_\-]/g, '_'), 64),
        ...fields,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteHistoryEntryFromCloud(
  userId: string,
  entryId: string
): Promise<void> {
  const safeId = entryId.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 128);
  const path = `users/${userId}/history/${safeId}`;
  const ref = doc(db, 'users', userId, 'history', safeId);
  try {
    await deleteDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CloudSubscriptions {
  unsubscribe: () => void;
}

export function subscribeToUserCloudData(
  userId: string,
  callbacks: {
    onPlanData: (planData: Partial<TimetableStore> | null) => void;
    onDaysData: (daysMap: Record<string, DayRecord>) => void;
    onHistoryData: (historyMap: Record<string, HistoryEntryRecord>) => void;
  }
): CloudSubscriptions {
  const planPath = `users/${userId}/settings/plan`;
  const daysPath = `users/${userId}/days`;
  const historyPath = `users/${userId}/history`;

  const unsubPlan = onSnapshot(
    doc(db, 'users', userId, 'settings', 'plan'),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onPlanData(null);
        return;
      }
      const d = snap.data();
      callbacks.onPlanData({
        planTitle: d.planTitle || DEFAULT_STORE.planTitle,
        planSubtitle: d.planSubtitle ?? DEFAULT_STORE.planSubtitle,
        startDate: d.startDate || DEFAULT_STORE.startDate,
        endDate: d.endDate || DEFAULT_STORE.endDate,
        wakePreset: d.wakePreset === '07:30' ? '07:30' : '07:00',
        categoryNames: { ...DEFAULT_CATEGORY_NAMES, ...(d.categoryNames || {}) },
        blocks: Array.isArray(d.blocks) && d.blocks.length > 0 ? d.blocks : DEFAULT_STORE.blocks,
        customCommuteIdeas: Array.isArray(d.customCommuteIdeas) ? d.customCommuteIdeas : [],
        alarms: d.alarms ? { ...DEFAULT_STORE.alarms, ...d.alarms } : DEFAULT_STORE.alarms,
      });
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, planPath);
    }
  );

  const daysQuery = query(
    collection(db, 'users', userId, 'days'),
    where('ownerId', '==', userId)
  );
  const unsubDays = onSnapshot(
    daysQuery,
    (snap) => {
      const nextDays: Record<string, DayRecord> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const completed: Record<string, boolean> = {};
        if (Array.isArray(d.completedIds)) {
          d.completedIds.forEach((id: string) => {
            completed[id] = true;
          });
        }
        const custom: DayRecord['custom'] = {};
        if (d.dayOverrides && typeof d.dayOverrides === 'object') {
          Object.entries(d.dayOverrides).forEach(([blockId, ov]) => {
            custom[blockId] = { ...(ov as Record<string, string>) };
          });
        }
        if (d.blockNotes && typeof d.blockNotes === 'object') {
          Object.entries(d.blockNotes).forEach(([blockId, note]) => {
            custom[blockId] = { ...(custom[blockId] || {}), note: String(note) };
          });
        }

        nextDays[docSnap.id] = {
          completed,
          custom,
          commuteIdeaId: d.commuteIdeaId || null,
          dayReflection: d.dayReflection || '',
          extraBlocks: Array.isArray(d.dayExtraBlocks) ? d.dayExtraBlocks : [],
          hiddenBlockIds: Array.isArray(d.dayHiddenBlockIds) ? d.dayHiddenBlockIds : [],
        };
      });
      callbacks.onDaysData(nextDays);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, daysPath);
    }
  );

  const historyQuery = query(
    collection(db, 'users', userId, 'history'),
    where('ownerId', '==', userId)
  );
  const unsubHistory = onSnapshot(
    historyQuery,
    (snap) => {
      const nextHistory: Record<string, HistoryEntryRecord> = {};
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.completedAt as Timestamp | undefined;
        nextHistory[docSnap.id] = {
          id: docSnap.id,
          dateStr: d.dateStr,
          blockId: d.blockId,
          blockTitle: d.blockTitle,
          category: (d.category || 'german') as CategoryKey,
          startTime: d.startTime || '07:00',
          endTime: d.endTime || '08:00',
          durationMins: Number(d.durationMins) || 30,
          note: d.note || '',
          completedAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      callbacks.onHistoryData(nextHistory);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, historyPath);
    }
  );

  return {
    unsubscribe: () => {
      unsubPlan();
      unsubDays();
      unsubHistory();
    },
  };
}
