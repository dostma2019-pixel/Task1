import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  BarChart3,
  Bell,
  Calendar,
  Cloud,
  History,
  ListChecks,
  LogOut,
  Moon,
  SlidersHorizontal,
  Sun,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  DEFAULT_ALARM_SETTINGS,
  DEFAULT_CATEGORY_NAMES,
  DEFAULT_SCHEDULE_0700,
  DEFAULT_STORE,
  LEGACY_STORAGE_KEY,
  STORAGE_KEY,
  THEME_KEY,
  buildDateRange,
  buildIcsCalendarFile,
  formatMonthYear,
  formatNiceDate,
  getAllCommuteIdeas,
  getTodayStr,
  parseDateStr,
  resolveBlocksForDay,
  timeToMinutes,
} from './data/schedule';
import { LANG_STORAGE_KEY, UI_TEXT } from './i18n/translations';
import type {
  ActiveAlarmEvent,
  AlarmSettings,
  AppView,
  BaseBlock,
  CategoryKey,
  CommuteIdea,
  DayRecord,
  HistoryEntryRecord,
  Language,
  TimetableStore,
} from './types/timetable';
import {
  getNotificationPermission,
  isAudioEngineUnlocked,
  playToneSequence,
  requestSystemNotificationPermission,
  sendSystemNotification,
  setBackgroundAudioKeepAlive,
  startRingingAlarm,
  stopRingingAlarm,
  syncScheduleWithPushServer,
  triggerServerDelayedPushTest,
  unlockAudioEngine,
} from './utils/alarmEngine';
import {
  deleteHistoryEntryFromCloud,
  saveDayProgressToCloud,
  savePlanSettingsToCloud,
  subscribeToUserCloudData,
  upsertHistoryEntryToCloud,
} from './utils/cloudSync';
import { DailyTimeline } from './components/DailyTimeline';
import { CalendarGrid } from './components/CalendarGrid';
import { HistoryArchive } from './components/HistoryArchive';
import { TimetableStudio } from './components/TimetableStudio';
import { AlarmsPanel } from './components/AlarmsPanel';
import { AnalyticsView, type GlobalStats } from './components/AnalyticsView';
import { AlarmRingingModal } from './components/AlarmRingingModal';
import { FloatingTimerBar, type TimerState } from './components/FloatingTimerBar';
import { EditBlockModal, type EditModalTarget } from './components/EditBlockModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

interface SnoozeEntry {
  triggerAt: number;
  event: ActiveAlarmEvent;
}

function loadStore(): TimetableStore {
  try {
    const rawV2 = localStorage.getItem(STORAGE_KEY);
    if (rawV2) {
      const parsed = JSON.parse(rawV2) as Partial<TimetableStore>;
      return {
        planTitle: parsed.planTitle || DEFAULT_STORE.planTitle,
        planSubtitle: parsed.planSubtitle ?? DEFAULT_STORE.planSubtitle,
        startDate: parsed.startDate || DEFAULT_STORE.startDate,
        endDate: parsed.endDate || DEFAULT_STORE.endDate,
        categoryNames: { ...DEFAULT_CATEGORY_NAMES, ...(parsed.categoryNames || {}) },
        blocks:
          Array.isArray(parsed.blocks) && parsed.blocks.length > 0
            ? parsed.blocks
            : DEFAULT_SCHEDULE_0700.map((b) => ({ ...b })),
        customCommuteIdeas: Array.isArray(parsed.customCommuteIdeas)
          ? parsed.customCommuteIdeas
          : [],
        days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
        history: parsed.history && typeof parsed.history === 'object' ? parsed.history : {},
        wakePreset: parsed.wakePreset === '07:30' ? '07:30' : '07:00',
        alarms: {
          ...DEFAULT_ALARM_SETTINGS,
          ...(parsed.alarms || {}),
          mutedBlockIds: { ...(parsed.alarms?.mutedBlockIds || {}) },
        },
      };
    }

    const rawV1 = localStorage.getItem(LEGACY_STORAGE_KEY);
    if (rawV1) {
      const p1 = JSON.parse(rawV1) as {
        days?: Record<string, DayRecord>;
        wakePreset?: '07:00' | '07:30';
        alarms?: AlarmSettings;
      };
      return {
        ...DEFAULT_STORE,
        days: p1.days || {},
        wakePreset: p1.wakePreset === '07:30' ? '07:30' : '07:00',
        alarms: p1.alarms ? { ...DEFAULT_ALARM_SETTINGS, ...p1.alarms } : DEFAULT_ALARM_SETTINGS,
      };
    }

    return DEFAULT_STORE;
  } catch {
    return DEFAULT_STORE;
  }
}

function loadLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'de' || saved === 'en') return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export default function App() {
  const [store, setStore] = useState<TimetableStore>(() => loadStore());
  const [lang, setLang] = useState<Language>(() => loadLanguage());

  const t = UI_TEXT[lang];
  const allDates = useMemo(
    () => buildDateRange(store.startDate, store.endDate),
    [store.startDate, store.endDate]
  );

  const [selectedDate, setSelectedDate] = useState<string>(() => {
    const today = getTodayStr();
    const dates = buildDateRange(DEFAULT_STORE.startDate, DEFAULT_STORE.endDate);
    return dates.includes(today) ? today : dates[0];
  });

  const [currentView, setCurrentView] = useState<AppView>('daily');
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== 'undefined') {
      return document.documentElement.classList.contains('dark');
    }
    return false;
  });

  // Firebase Auth & Cloud Sync State
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const hasSeededCloudRef = useRef(false);
  const storeRef = useRef<TimetableStore>(store);
  storeRef.current = store;

  // Live 1-second clock
  const [now, setNow] = useState<Date>(() => new Date());

  // Modals, Toast, Notifications & Wake Lock
  const [editTarget, setEditTarget] = useState<EditModalTarget | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [activeAlarm, setActiveAlarm] = useState<ActiveAlarmEvent | null>(null);
  const [toast, setToast] = useState<{ message: string; id: number } | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    getNotificationPermission()
  );
  const [pushSynced, setPushSynced] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState<boolean>(() => isAudioEngineUnlocked());
  const [lockScreenTestCountdown, setLockScreenTestCountdown] = useState<number | null>(null);
  const [wakeLockActive, setWakeLockActive] = useState(false);

  const firedAlarmKeysRef = useRef<Set<string>>(new Set());
  const snoozeQueueRef = useRef<SnoozeEntry[]>([]);
  const wakeLockSentinelRef = useRef<{ release: () => Promise<void> } | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lockScreenTestTimerRef = useRef<number | null>(null);

  // Floating Focus Timer
  const [timer, setTimer] = useState<TimerState>({
    active: false,
    running: false,
    blockId: null,
    dateStr: null,
    title: '',
    category: 'german',
    totalSeconds: 0,
    remainingSeconds: 0,
  });

  const showToast = useCallback((message: string) => {
    setToast({ message, id: Date.now() });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Persist language choice & document lang attribute
  const handleChangeLang = (nextLang: Language) => {
    if (nextLang === lang) return;
    setLang(nextLang);
    document.documentElement.lang = nextLang;
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // Ignore
    }
    showToast(UI_TEXT[nextLang].toasts.languageSwitched);
  };

  useEffect(() => {
    if (!allDates.includes(selectedDate)) {
      const today = getTodayStr();
      setSelectedDate(allDates.includes(today) ? today : allDates[0]);
    }
  }, [allDates, selectedDate]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Ignore quota errors
    }
  }, [store]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
      if (!u) {
        hasSeededCloudRef.current = false;
      }
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    if (!authReady || !user || !user.emailVerified) return;

    const uid = user.uid;
    const sub = subscribeToUserCloudData(uid, {
      onPlanData: (cloudPlan) => {
        if (!cloudPlan) {
          if (!hasSeededCloudRef.current) {
            hasSeededCloudRef.current = true;
            const current = storeRef.current;
            savePlanSettingsToCloud(uid, current).catch(() => {});
            Object.entries(current.days).forEach(([dStr, dRec]) => {
              const resolved = resolveBlocksForDay(current, dStr, 'en');
              const loggedMins = resolved
                .filter((b) => b.isDone)
                .reduce((acc, b) => acc + b.durationMins, 0);
              saveDayProgressToCloud(uid, dStr, dRec, resolved.length, loggedMins).catch(() => {});
            });
            Object.values(current.history).forEach((h) => {
              upsertHistoryEntryToCloud(uid, h).catch(() => {});
            });
          }
          return;
        }
        hasSeededCloudRef.current = true;
        setStore((prev) => ({
          ...prev,
          ...cloudPlan,
        }));
      },
      onDaysData: (cloudDays) => {
        setStore((prev) => ({
          ...prev,
          days: { ...prev.days, ...cloudDays },
        }));
      },
      onHistoryData: (cloudHistory) => {
        setStore((prev) => ({
          ...prev,
          history: { ...prev.history, ...cloudHistory },
        }));
      },
    });

    return () => sub.unsubscribe();
  }, [authReady, user]);

  const syncPlanIfSignedIn = useCallback(
    (nextStore: TimetableStore) => {
      if (user && user.emailVerified) {
        savePlanSettingsToCloud(user.uid, nextStore).catch(() => {});
      }
    },
    [user]
  );

  const syncDayIfSignedIn = useCallback(
    (nextStore: TimetableStore, dateStr: string) => {
      if (!user || !user.emailVerified) return;
      const dayRec = nextStore.days[dateStr] || { completed: {}, custom: {} };
      const resolved = resolveBlocksForDay(nextStore, dateStr, 'en');
      const loggedMins = resolved
        .filter((b) => b.isDone)
        .reduce((acc, b) => acc + b.durationMins, 0);
      saveDayProgressToCloud(user.uid, dateStr, dayRec, resolved.length, loggedMins).catch(
        () => {}
      );
    },
    [user]
  );

  useEffect(() => {
    const handleFirstGesture = () => {
      if (unlockAudioEngine()) {
        setAudioUnlocked(true);
      }
    };
    window.addEventListener('pointerdown', handleFirstGesture, { once: true });
    window.addEventListener('keydown', handleFirstGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('keydown', handleFirstGesture);
    };
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const wakeLockSupported = typeof navigator !== 'undefined' && 'wakeLock' in navigator;

  useEffect(() => {
    if (!wakeLockSupported) return;
    let cancelled = false;

    const acquire = async () => {
      if (!store.alarms.keepAwakeEnabled) {
        if (wakeLockSentinelRef.current) {
          await wakeLockSentinelRef.current.release().catch(() => {});
          wakeLockSentinelRef.current = null;
          setWakeLockActive(false);
        }
        return;
      }
      try {
        const nav = navigator as unknown as {
          wakeLock: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> };
        };
        const sentinel = await nav.wakeLock.request('screen');
        if (cancelled) {
          await sentinel.release().catch(() => {});
          return;
        }
        wakeLockSentinelRef.current = sentinel;
        setWakeLockActive(true);
      } catch {
        setWakeLockActive(false);
      }
    };

    acquire();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && store.alarms.keepAwakeEnabled) {
        acquire();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      if (wakeLockSentinelRef.current) {
        wakeLockSentinelRef.current.release().catch(() => {});
        wakeLockSentinelRef.current = null;
        setWakeLockActive(false);
      }
    };
  }, [store.alarms.keepAwakeEnabled, wakeLockSupported]);

  const selectedDayBlocks = useMemo(
    () => resolveBlocksForDay(store, selectedDate, lang),
    [store, selectedDate, lang]
  );

  const todayStr = getTodayStr();
  const todayBlocks = useMemo(
    () => resolveBlocksForDay(store, todayStr, lang),
    [store, todayStr, lang]
  );

  const commutePool = useMemo(() => getAllCommuteIdeas(store), [store]);

  const fireAlarmEvent = useCallback(
    (event: ActiveAlarmEvent) => {
      setActiveAlarm(event);
      startRingingAlarm(
        store.alarms.soundProfile,
        event.kind,
        store.alarms.vibrateEnabled,
        `${event.kind === 'start' ? 'Start' : 'Finished'}: ${event.blockTitle}`,
        () => {
          stopRingingAlarm();
          setActiveAlarm(null);
        }
      );

      const notifTitle =
        event.kind === 'start'
          ? `${lang === 'de' ? '⏰ Start' : '⏰ Start'}: ${event.blockTitle}`
          : event.kind === 'prewarning'
          ? `${lang === 'de' ? '⏳ Noch 5 Min.' : '⏳ 5 min left'}: ${event.blockTitle}`
          : `${lang === 'de' ? '✅ Beendet' : '✅ Finished'}: ${event.blockTitle}`;

      const notifBody =
        event.kind === 'start'
          ? lang === 'de'
            ? `Dein Lernblock beginnt jetzt (${event.scheduledTime}).`
            : `Scheduled block begins now (${event.scheduledTime}).`
          : event.kind === 'prewarning'
          ? lang === 'de'
            ? 'Schließe deine Notizen ab vor dem nächsten Block.'
            : 'Wrap up your notes before the next block begins.'
          : event.nextBlockTitle
          ? lang === 'de'
            ? `Block beendet (${event.scheduledTime}). Als Nächstes: ${event.nextBlockTitle}.`
            : `Block finished (${event.scheduledTime}). Up next: ${event.nextBlockTitle}.`
          : lang === 'de'
          ? `Letzter Block für heute beendet (${event.scheduledTime}).`
          : `Final block finished (${event.scheduledTime}).`;

      void sendSystemNotification(notifTitle, notifBody, event.uid);
    },
    [store.alarms.soundProfile, store.alarms.vibrateEnabled, lang]
  );

  // Sync active daily schedule and alarm rules to Web Push backend whenever blocks/settings/permission change
  useEffect(() => {
    if (notifPerm !== 'granted') {
      setPushSynced(false);
      return;
    }
    let cancelled = false;
    syncScheduleWithPushServer({
      blocks: todayBlocks,
      alarms: store.alarms,
      lang,
    }).then((ok) => {
      if (!cancelled) setPushSynced(ok);
    });
    return () => {
      cancelled = true;
    };
  }, [todayBlocks, store.alarms, lang, notifPerm]);

  // Keep background audio keep-alive synced when keepAwakeEnabled is turned on
  useEffect(() => {
    setBackgroundAudioKeepAlive(
      store.alarms.keepAwakeEnabled && store.alarms.masterEnabled,
      'Takt 4-Month Timetable Active'
    );
  }, [store.alarms.keepAwakeEnabled, store.alarms.masterEnabled]);

  // Listen for Service Worker push alarm wake messages so the in-app chime + modal also open
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        payload?: {
          kind?: 'start' | 'end' | 'prewarning' | 'test';
          blockId?: string;
          blockTitle?: string;
          scheduledTime?: string;
        };
      };
      if (!data || (data.type !== 'TAKT_PUSH_ALARM' && data.type !== 'TAKT_NOTIFICATION_CLICK')) {
        return;
      }
      const p = data.payload || {};
      const sample =
        todayBlocks.find((b) => b.id === p.blockId) || todayBlocks[1] || todayBlocks[0];
      if (!sample) return;

      const mappedKind: 'start' | 'end' | 'prewarning' =
        p.kind === 'end' ? 'end' : p.kind === 'prewarning' ? 'prewarning' : 'start';

      setActiveAlarm({
        uid: `sw-${Date.now()}`,
        blockId: sample.id,
        blockTitle: p.blockTitle || sample.title,
        category: sample.category,
        kind: mappedKind,
        scheduledTime: p.scheduledTime || sample.start,
        triggeredAt: Date.now(),
      });
      startRingingAlarm(
        store.alarms.soundProfile,
        mappedKind,
        store.alarms.vibrateEnabled,
        p.blockTitle || sample.title
      );
    };
    navigator.serviceWorker.addEventListener('message', handleSwMessage);
    return () => navigator.serviceWorker.removeEventListener('message', handleSwMessage);
  }, [todayBlocks, store.alarms.soundProfile, store.alarms.vibrateEnabled]);

  useEffect(() => {
    if (!store.alarms.masterEnabled) return;

    const nowMs = now.getTime();
    const hh = String(now.getHours()).padStart(2, '0');
    const mm = String(now.getMinutes()).padStart(2, '0');
    const ss = now.getSeconds();
    const currentHHMM = `${hh}:${mm}`;
    const currentTotalMins = now.getHours() * 60 + now.getMinutes();

    if (snoozeQueueRef.current.length > 0) {
      const dueIdx = snoozeQueueRef.current.findIndex((s) => nowMs >= s.triggerAt);
      if (dueIdx !== -1) {
        const [due] = snoozeQueueRef.current.splice(dueIdx, 1);
        fireAlarmEvent({ ...due.event, triggeredAt: nowMs });
        return;
      }
    }

    if (ss > 15) return;

    for (let i = 0; i < todayBlocks.length; i++) {
      const block = todayBlocks[i];
      if (block.alarmMuted) continue;
      const nextBlock = todayBlocks[i + 1];

      if (store.alarms.startAlarmsEnabled && block.start === currentHHMM) {
        const key = `${todayStr}:${block.id}:start:${block.start}`;
        if (!firedAlarmKeysRef.current.has(key)) {
          firedAlarmKeysRef.current.add(key);
          fireAlarmEvent({
            uid: key,
            blockId: block.id,
            blockTitle: block.title,
            nextBlockTitle: nextBlock?.title,
            category: block.category,
            kind: 'start',
            scheduledTime: block.start,
            triggeredAt: nowMs,
          });
          return;
        }
      }

      if (store.alarms.endAlarmsEnabled && block.end === currentHHMM) {
        const key = `${todayStr}:${block.id}:end:${block.end}`;
        if (!firedAlarmKeysRef.current.has(key)) {
          firedAlarmKeysRef.current.add(key);
          fireAlarmEvent({
            uid: key,
            blockId: block.id,
            blockTitle: block.title,
            nextBlockTitle: nextBlock?.title,
            category: block.category,
            kind: 'end',
            scheduledTime: block.end,
            triggeredAt: nowMs,
          });
          return;
        }
      }

      if (store.alarms.preWarningMinutes === 5) {
        const endMins = timeToMinutes(block.end);
        if (endMins - 5 === currentTotalMins) {
          const key = `${todayStr}:${block.id}:pre5:${block.end}`;
          if (!firedAlarmKeysRef.current.has(key)) {
            firedAlarmKeysRef.current.add(key);
            fireAlarmEvent({
              uid: key,
              blockId: block.id,
              blockTitle: block.title,
              nextBlockTitle: nextBlock?.title,
              category: block.category,
              kind: 'prewarning',
              scheduledTime: currentHHMM,
              triggeredAt: nowMs,
            });
            return;
          }
        }
      }
    }
  }, [now, store.alarms, todayBlocks, todayStr, fireAlarmEvent]);

  const handleToggleComplete = useCallback(
    (blockId: string, dateOverride?: string, forceComplete?: boolean) => {
      const targetDate = dateOverride || selectedDate;
      const currentStore = storeRef.current;
      const resolvedList = resolveBlocksForDay(currentStore, targetDate, lang);
      const block = resolvedList.find((b) => b.id === blockId);
      if (!block) return;

      const day = currentStore.days[targetDate] || { completed: {}, custom: {} };
      const nextDone = forceComplete !== undefined ? forceComplete : !day.completed[blockId];
      const historyId = `${targetDate}_${blockId}`;

      const nextHistory = { ...currentStore.history };
      let createdEntry: HistoryEntryRecord | null = null;

      if (nextDone) {
        createdEntry = {
          id: historyId,
          dateStr: targetDate,
          blockId,
          blockTitle: block.title,
          category: block.category,
          startTime: block.start,
          endTime: block.end,
          durationMins: block.durationMins,
          note: block.note || '',
          completedAtMs: Date.now(),
        };
        nextHistory[historyId] = createdEntry;
      } else {
        delete nextHistory[historyId];
      }

      const nextStore: TimetableStore = {
        ...currentStore,
        days: {
          ...currentStore.days,
          [targetDate]: {
            ...day,
            completed: { ...day.completed, [blockId]: nextDone },
          },
        },
        history: nextHistory,
      };

      setStore(nextStore);
      syncDayIfSignedIn(nextStore, targetDate);
      if (user && user.emailVerified) {
        if (createdEntry) {
          upsertHistoryEntryToCloud(user.uid, createdEntry).catch(() => {});
        } else {
          deleteHistoryEntryFromCloud(user.uid, historyId).catch(() => {});
        }
      }
    },
    [selectedDate, syncDayIfSignedIn, user, lang]
  );

  useEffect(() => {
    if (!timer.active || !timer.running) return;
    const id = window.setInterval(() => {
      setTimer((prev) => {
        if (!prev.active || !prev.running) return prev;
        if (prev.remainingSeconds > 1) {
          return { ...prev, remainingSeconds: prev.remainingSeconds - 1 };
        }
        return { ...prev, remainingSeconds: 0, running: false };
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [timer.active, timer.running]);

  const prevRemainingRef = useRef<number>(timer.remainingSeconds);
  useEffect(() => {
    if (
      timer.active &&
      prevRemainingRef.current > 0 &&
      timer.remainingSeconds === 0 &&
      timer.blockId &&
      timer.dateStr
    ) {
      handleToggleComplete(timer.blockId, timer.dateStr, true);
      const nowHHMM = `${String(new Date().getHours()).padStart(2, '0')}:${String(
        new Date().getMinutes()
      ).padStart(2, '0')}`;
      fireAlarmEvent({
        uid: `timer-${timer.blockId}-${Date.now()}`,
        blockId: timer.blockId,
        blockTitle: timer.title,
        category: timer.category,
        kind: 'timer',
        scheduledTime: nowHHMM,
        triggeredAt: Date.now(),
      });
    }
    prevRemainingRef.current = timer.remainingSeconds;
  }, [timer, fireAlarmEvent, handleToggleComplete]);

  const nextAlarmInfo = useMemo(() => {
    if (!store.alarms.masterEnabled) return null;
    const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    const candidates: Array<{
      sec: number;
      blockTitle: string;
      kind: 'start' | 'end';
      timeStr: string;
    }> = [];

    todayBlocks.forEach((b) => {
      if (b.alarmMuted) return;
      if (store.alarms.startAlarmsEnabled) {
        const sSec = timeToMinutes(b.start) * 60;
        if (sSec > nowSec) {
          candidates.push({ sec: sSec, blockTitle: b.title, kind: 'start', timeStr: b.start });
        }
      }
      if (store.alarms.endAlarmsEnabled) {
        const eSec = timeToMinutes(b.end) * 60;
        if (eSec > nowSec) {
          candidates.push({ sec: eSec, blockTitle: b.title, kind: 'end', timeStr: b.end });
        }
      }
    });

    candidates.sort((a, b) => a.sec - b.sec);
    const next = candidates[0];
    if (!next) return null;

    const diffSec = next.sec - nowSec;
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    const countdownText =
      hrs > 0
        ? `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`
        : `${mins}m ${String(secs).padStart(2, '0')}s`;

    return {
      blockTitle: next.blockTitle,
      kind: next.kind,
      timeStr: next.timeStr,
      countdownText,
    };
  }, [now, store.alarms, todayBlocks]);

  const globalStats: GlobalStats = useMemo(() => {
    let totalBlocksCompleted = 0;
    let totalMinutesLogged = 0;
    let perfectDays = 0;

    const categoryStats: GlobalStats['categoryStats'] = {
      german: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      sport: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      commute: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      course: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      finance: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      leisure: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
      break: { completedMins: 0, totalTargetMins: 0, completedBlocks: 0 },
    };

    const masterBlocks = store.blocks || DEFAULT_SCHEDULE_0700;
    const sampleDay = resolveBlocksForDay(store, allDates[0], lang);
    sampleDay.forEach((b) => {
      categoryStats[b.category].totalTargetMins += b.durationMins * allDates.length;
    });

    const monthBucketMap = new Map<
      string,
      { key: string; label: string; totalBlocks: number; doneBlocks: number }
    >();

    const dayCompletionMap: Record<string, number> = {};

    allDates.forEach((dStr) => {
      const resolved = resolveBlocksForDay(store, dStr, lang);
      const doneList = resolved.filter((b) => b.isDone);
      const doneToday = doneList.length;

      dayCompletionMap[dStr] = doneToday;
      totalBlocksCompleted += doneToday;
      if (resolved.length > 0 && doneToday >= resolved.length) perfectDays++;

      doneList.forEach((b) => {
        totalMinutesLogged += b.durationMins;
        if (categoryStats[b.category]) {
          categoryStats[b.category].completedMins += b.durationMins;
          categoryStats[b.category].completedBlocks += 1;
        }
      });

      const dt = parseDateStr(dStr);
      const mKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
      if (!monthBucketMap.has(mKey)) {
        monthBucketMap.set(mKey, {
          key: mKey,
          label: formatMonthYear(dt, lang),
          totalBlocks: 0,
          doneBlocks: 0,
        });
      }
      const bucket = monthBucketMap.get(mKey)!;
      bucket.totalBlocks += resolved.length;
      bucket.doneBlocks += doneToday;
    });

    let anchorIdx = allDates.includes(todayStr)
      ? allDates.indexOf(todayStr)
      : Math.max(0, allDates.indexOf(selectedDate));
    if (
      anchorIdx > 0 &&
      (dayCompletionMap[allDates[anchorIdx]] || 0) === 0 &&
      (dayCompletionMap[allDates[anchorIdx - 1]] || 0) > 0
    ) {
      anchorIdx -= 1;
    }
    let streak = 0;
    for (let i = anchorIdx; i >= 0; i--) {
      if ((dayCompletionMap[allDates[i]] || 0) > 0) {
        streak++;
      } else {
        break;
      }
    }

    return {
      totalDays: allDates.length,
      totalBlocksCompleted,
      totalPossibleBlocks: allDates.length * masterBlocks.length,
      totalHoursLogged: totalMinutesLogged / 60,
      perfectDays,
      streak,
      selectedDayNumber: Math.max(1, allDates.indexOf(selectedDate) + 1),
      categoryStats,
      monthBuckets: Array.from(monthBucketMap.values()),
      dayCompletionMap,
    };
  }, [store, allDates, selectedDate, todayStr, lang]);

  // =========================================================================
  // MUTATION HANDLERS
  // =========================================================================

  const handleToggleTheme = () => {
    const nextDark = !isDark;
    setIsDark(nextDark);
    document.documentElement.classList.toggle('dark', nextDark);
    try {
      localStorage.setItem(THEME_KEY, nextDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  };

  const handleSignInCloud = async () => {
    try {
      await signInWithGoogle();
      showToast(t.toasts.cloudConnected);
    } catch {
      showToast(t.toasts.cloudCancelled);
    }
  };

  const handleSignOutCloud = async () => {
    await signOutUser();
    showToast(t.toasts.signedOut);
  };

  const handleJumpToday = () => {
    const today = getTodayStr();
    setSelectedDate(allDates.includes(today) ? today : allDates[0]);
    setCurrentView('daily');
    showToast(allDates.includes(today) ? t.toasts.jumpedToday : t.toasts.jumpedDay1);
  };

  const handleCompleteAllDay = () => {
    const day = store.days[selectedDate] || { completed: {}, custom: {} };
    const allDone: Record<string, boolean> = { ...day.completed };
    const nextHistory = { ...store.history };
    const newEntries: HistoryEntryRecord[] = [];

    selectedDayBlocks.forEach((b) => {
      allDone[b.id] = true;
      const hId = `${selectedDate}_${b.id}`;
      const entry: HistoryEntryRecord = {
        id: hId,
        dateStr: selectedDate,
        blockId: b.id,
        blockTitle: b.title,
        category: b.category,
        startTime: b.start,
        endTime: b.end,
        durationMins: b.durationMins,
        note: b.note || '',
        completedAtMs: Date.now(),
      };
      nextHistory[hId] = entry;
      newEntries.push(entry);
    });

    const nextStore: TimetableStore = {
      ...store,
      days: {
        ...store.days,
        [selectedDate]: { ...day, completed: allDone },
      },
      history: nextHistory,
    };
    setStore(nextStore);
    syncDayIfSignedIn(nextStore, selectedDate);
    if (user && user.emailVerified) {
      newEntries.forEach((e) => upsertHistoryEntryToCloud(user.uid, e).catch(() => {}));
    }
    showToast(t.toasts.allCompleted(selectedDayBlocks.length));
  };

  const handleResetDay = () => {
    setConfirmDialog({
      title: t.dialogs.resetDayTitle,
      message: t.dialogs.resetDayMsg(formatNiceDate(selectedDate, lang)),
      confirmLabel: t.dialogs.resetDayConfirm,
      onConfirm: () => {
        const day = store.days[selectedDate] || { completed: {}, custom: {} };
        const nextHistory = { ...store.history };
        const removedIds: string[] = [];
        Object.keys(day.completed || {}).forEach((bId) => {
          const hId = `${selectedDate}_${bId}`;
          if (nextHistory[hId]) {
            delete nextHistory[hId];
            removedIds.push(hId);
          }
        });

        const nextStore: TimetableStore = {
          ...store,
          days: {
            ...store.days,
            [selectedDate]: { ...day, completed: {} },
          },
          history: nextHistory,
        };
        setStore(nextStore);
        syncDayIfSignedIn(nextStore, selectedDate);
        if (user && user.emailVerified) {
          removedIds.forEach((id) => deleteHistoryEntryFromCloud(user.uid, id).catch(() => {}));
        }
        showToast(t.toasts.dayCleared);
      },
    });
  };

  const handleSaveReflection = (text: string) => {
    const day = store.days[selectedDate] || { completed: {}, custom: {} };
    const nextStore: TimetableStore = {
      ...store,
      days: {
        ...store.days,
        [selectedDate]: { ...day, dayReflection: text },
      },
    };
    setStore(nextStore);
    syncDayIfSignedIn(nextStore, selectedDate);
    showToast(t.toasts.reflectionSaved);
  };

  const handleChangeWakePreset = (preset: '07:00' | '07:30') => {
    const nextStore: TimetableStore = { ...store, wakePreset: preset };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
    showToast(t.toasts.wakeSet(preset));
  };

  const handleStartTimer = (blockId: string) => {
    unlockAudioEngine();
    const block = selectedDayBlocks.find((b) => b.id === blockId);
    if (!block) return;
    const secs = block.durationMins * 60;
    setTimer({
      active: true,
      running: true,
      blockId: block.id,
      dateStr: selectedDate,
      title: block.title,
      category: block.category,
      totalSeconds: secs,
      remainingSeconds: secs,
    });
    showToast(t.toasts.timerStarted(block.title));
  };

  const handleToggleBlockAlarm = (blockId: string) => {
    unlockAudioEngine();
    const nextStore: TimetableStore = {
      ...store,
      alarms: {
        ...store.alarms,
        mutedBlockIds: {
          ...store.alarms.mutedBlockIds,
          [blockId]: !store.alarms.mutedBlockIds[blockId],
        },
      },
    };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
  };

  const handleSaveBlockModal = (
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
  ) => {
    const isCreate = !payload.id;
    const newId = payload.id || `b_${Date.now().toString(36)}`;

    if (scope === 'master') {
      const existsInMaster = store.blocks.some((b) => b.id === newId);
      const nextBlocks: BaseBlock[] = existsInMaster
        ? store.blocks.map((b) =>
            b.id === newId
              ? {
                  ...b,
                  title: payload.title,
                  desc: payload.desc,
                  category: payload.category,
                  start: payload.start,
                  end: payload.end,
                  isCommute: payload.isCommute,
                }
              : b
          )
        : [
            ...store.blocks,
            {
              id: newId,
              title: payload.title,
              desc: payload.desc,
              category: payload.category,
              start: payload.start,
              end: payload.end,
              isCommute: payload.isCommute,
            },
          ].sort((a, b) => timeToMinutes(a.start) - timeToMinutes(b.start));

      const day = store.days[selectedDate] || { completed: {}, custom: {} };
      const nextCustom = { ...day.custom };
      if (!isCreate) {
        nextCustom[newId] = { note: payload.note };
      }

      const nextStore: TimetableStore = {
        ...store,
        blocks: nextBlocks,
        days: isCreate
          ? store.days
          : {
              ...store.days,
              [selectedDate]: { ...day, custom: nextCustom },
            },
      };

      const hId = `${selectedDate}_${newId}`;
      if (!isCreate && nextStore.history[hId]) {
        nextStore.history = {
          ...nextStore.history,
          [hId]: {
            ...nextStore.history[hId],
            blockTitle: payload.title,
            category: payload.category,
            startTime: payload.start,
            endTime: payload.end,
            note: payload.note,
          },
        };
        if (user && user.emailVerified) {
          upsertHistoryEntryToCloud(user.uid, nextStore.history[hId]).catch(() => {});
        }
      }

      setStore(nextStore);
      syncPlanIfSignedIn(nextStore);
      if (!isCreate) syncDayIfSignedIn(nextStore, selectedDate);
      showToast(isCreate ? t.toasts.addedMaster : t.toasts.updatedMaster);
    } else {
      const day = store.days[selectedDate] || { completed: {}, custom: {} };
      let nextDay: DayRecord;

      if (isCreate) {
        const extra: BaseBlock = {
          id: newId,
          title: payload.title,
          desc: payload.desc,
          category: payload.category,
          start: payload.start,
          end: payload.end,
          isCommute: payload.isCommute,
        };
        nextDay = {
          ...day,
          extraBlocks: [...(day.extraBlocks || []), extra],
        };
      } else {
        nextDay = {
          ...day,
          custom: {
            ...day.custom,
            [newId]: {
              title: payload.title,
              desc: payload.desc,
              category: payload.category,
              start: payload.start,
              end: payload.end,
              note: payload.note,
            },
          },
        };
      }

      const nextStore: TimetableStore = {
        ...store,
        days: { ...store.days, [selectedDate]: nextDay },
      };

      const hId = `${selectedDate}_${newId}`;
      if (!isCreate && nextStore.history[hId]) {
        nextStore.history = {
          ...nextStore.history,
          [hId]: {
            ...nextStore.history[hId],
            blockTitle: payload.title,
            category: payload.category,
            startTime: payload.start,
            endTime: payload.end,
            note: payload.note,
          },
        };
        if (user && user.emailVerified) {
          upsertHistoryEntryToCloud(user.uid, nextStore.history[hId]).catch(() => {});
        }
      }

      setStore(nextStore);
      syncDayIfSignedIn(nextStore, selectedDate);
      showToast(isCreate ? t.toasts.addedToday : t.toasts.updatedDay);
    }
  };

  const handleDeleteBlock = (blockId: string, scope: 'day' | 'master') => {
    if (scope === 'master') {
      const nextBlocks = store.blocks.filter((b) => b.id !== blockId);
      const nextStore: TimetableStore = { ...store, blocks: nextBlocks };
      setStore(nextStore);
      syncPlanIfSignedIn(nextStore);
      showToast(t.toasts.removedMaster);
    } else {
      const day = store.days[selectedDate] || { completed: {}, custom: {} };
      const isExtra = (day.extraBlocks || []).some((b) => b.id === blockId);
      const nextDay: DayRecord = isExtra
        ? { ...day, extraBlocks: (day.extraBlocks || []).filter((b) => b.id !== blockId) }
        : {
            ...day,
            hiddenBlockIds: Array.from(new Set([...(day.hiddenBlockIds || []), blockId])),
          };
      const nextStore: TimetableStore = {
        ...store,
        days: { ...store.days, [selectedDate]: nextDay },
      };
      setStore(nextStore);
      syncDayIfSignedIn(nextStore, selectedDate);
      showToast(t.toasts.removedDay);
    }
  };

  const handleUpdatePlanMeta = (patch: {
    planTitle: string;
    planSubtitle: string;
    startDate: string;
    endDate: string;
    categoryNames: Record<CategoryKey, string>;
  }) => {
    const nextStore: TimetableStore = {
      ...store,
      planTitle: patch.planTitle,
      planSubtitle: patch.planSubtitle,
      startDate: patch.startDate,
      endDate: patch.endDate,
      categoryNames: patch.categoryNames,
    };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
    showToast(t.toasts.savedMeta);
  };

  const handleMoveMasterBlock = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= store.blocks.length) return;
    const nextBlocks = [...store.blocks];
    const [moved] = nextBlocks.splice(index, 1);
    nextBlocks.splice(targetIdx, 0, moved);
    const nextStore: TimetableStore = { ...store, blocks: nextBlocks };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
  };

  const handleSortBlocksByTime = () => {
    const nextBlocks = [...store.blocks].sort(
      (a, b) => timeToMinutes(a.start) - timeToMinutes(b.start)
    );
    const nextStore: TimetableStore = { ...store, blocks: nextBlocks };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
    showToast(t.toasts.sortedTime);
  };

  const handleResetMasterTemplate = () => {
    setConfirmDialog({
      title: t.dialogs.restoreMasterTitle,
      message: t.dialogs.restoreMasterMsg,
      confirmLabel: t.dialogs.restoreMasterConfirm,
      onConfirm: () => {
        const nextStore: TimetableStore = {
          ...store,
          blocks: DEFAULT_SCHEDULE_0700.map((b) => ({ ...b })),
          categoryNames: { ...DEFAULT_CATEGORY_NAMES },
        };
        setStore(nextStore);
        syncPlanIfSignedIn(nextStore);
        showToast(t.toasts.restoredDefaults);
      },
    });
  };

  const handleAddCommuteIdea = (idea: Omit<CommuteIdea, 'id' | 'isCustom'>) => {
    const newIdea: CommuteIdea = {
      ...idea,
      id: `cust_${Date.now().toString(36)}`,
      isCustom: true,
    };
    const nextStore: TimetableStore = {
      ...store,
      customCommuteIdeas: [...store.customCommuteIdeas, newIdea],
    };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
    showToast(t.toasts.addedCommute(newIdea.title));
  };

  const handleDeleteCommuteIdea = (ideaId: string) => {
    const nextStore: TimetableStore = {
      ...store,
      customCommuteIdeas: store.customCommuteIdeas.filter((c) => c.id !== ideaId),
    };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
    showToast(t.toasts.removedCommute);
  };

  const handleShuffleCommute = () => {
    const currentId = selectedDayBlocks.find((b) => b.commuteSuggestion)?.commuteSuggestion?.id;
    const pool = commutePool.filter((c) => c.id !== currentId);
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) handleSelectCommuteIdea(pick.id);
  };

  const handleSelectCommuteIdea = (ideaId: string) => {
    const idea = commutePool.find((c) => c.id === ideaId);
    const day = store.days[selectedDate] || { completed: {}, custom: {} };
    const nextStore: TimetableStore = {
      ...store,
      days: {
        ...store.days,
        [selectedDate]: { ...day, commuteIdeaId: ideaId },
      },
    };
    setStore(nextStore);
    syncDayIfSignedIn(nextStore, selectedDate);
    if (idea) showToast(t.toasts.commuteSet(idea.title));
  };

  const handleUpdateAlarmSettings = (patch: Partial<AlarmSettings>) => {
    unlockAudioEngine();
    if (patch.soundProfile) {
      playToneSequence(patch.soundProfile, 'start');
    }
    const nextStore: TimetableStore = {
      ...store,
      alarms: { ...store.alarms, ...patch },
    };
    setStore(nextStore);
    syncPlanIfSignedIn(nextStore);
  };

  const handleRequestNotifications = async () => {
    if (unlockAudioEngine()) {
      setAudioUnlocked(true);
    }
    const res = await requestSystemNotificationPermission();
    setNotifPerm(res);
    if (res === 'granted') {
      const synced = await syncScheduleWithPushServer({
        blocks: todayBlocks,
        alarms: store.alarms,
        lang,
      });
      setPushSynced(synced);
      showToast(t.toasts.notifEnabled);
      void sendSystemNotification(
        lang === 'de' ? 'Takt Hintergrund-Alarme aktiv' : 'Takt Background Alarms Ready',
        lang === 'de'
          ? 'Du wirst bei Beginn und Ende jedes Lernblocks benachrichtigt — auch bei gesperrtem Display.'
          : 'You will be notified when study blocks begin and finish — even when your screen is off.',
        'takt-ready'
      );
    } else if (res === 'denied') {
      showToast(t.toasts.notifBlocked);
    }
  };

  const handleUnlockAudio = () => {
    const ok = unlockAudioEngine();
    setAudioUnlocked(ok);
    setBackgroundAudioKeepAlive(true, 'Takt Speaker Ready');
    playToneSequence(store.alarms.soundProfile, 'start');
    showToast(
      lang === 'de'
        ? 'Handy-Lautsprecher & Hintergrund-Audio aktiviert'
        : 'Phone speaker & background audio unlocked'
    );
  };

  const handleStart10sLockScreenTest = async () => {
    if (lockScreenTestCountdown !== null) return;

    // 1. Prime speaker & background audio channel immediately on user tap
    if (unlockAudioEngine()) {
      setAudioUnlocked(true);
    }
    setBackgroundAudioKeepAlive(true, 'Takt 10s Lock-Screen Test');

    // 2. Ensure notifications are requested if still default
    let currentPerm = notifPerm;
    if (currentPerm === 'default') {
      currentPerm = await requestSystemNotificationPermission();
      setNotifPerm(currentPerm);
    }

    const sampleBlock = todayBlocks[1] || todayBlocks[0];
    const blockTitle = sampleBlock ? sampleBlock.title : 'German Vocabulary';

    // 3. Schedule real server Web Push for now + 10 seconds so Service Worker wakes locked phone
    if (currentPerm === 'granted') {
      void triggerServerDelayedPushTest({
        delaySeconds: 10,
        lang,
        blockTitle,
      });
    }

    // 4. Run 10-second live countdown + client fallback alarm trigger
    let remaining = 10;
    setLockScreenTestCountdown(remaining);
    if (lockScreenTestTimerRef.current !== null) {
      window.clearInterval(lockScreenTestTimerRef.current);
    }

    const targetMs = Date.now() + 10000;
    lockScreenTestTimerRef.current = window.setInterval(() => {
      const secsLeft = Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
      if (secsLeft > 0) {
        setLockScreenTestCountdown(secsLeft);
      } else {
        if (lockScreenTestTimerRef.current !== null) {
          window.clearInterval(lockScreenTestTimerRef.current);
          lockScreenTestTimerRef.current = null;
        }
        setLockScreenTestCountdown(null);
        const nowDate = new Date();
        const nowHHMM = `${String(nowDate.getHours()).padStart(2, '0')}:${String(
          nowDate.getMinutes()
        ).padStart(2, '0')}`;
        if (sampleBlock) {
          fireAlarmEvent({
            uid: `locktest-${Date.now()}`,
            blockId: sampleBlock.id,
            blockTitle: sampleBlock.title,
            nextBlockTitle: todayBlocks[2]?.title,
            category: sampleBlock.category,
            kind: 'start',
            scheduledTime: nowHHMM,
            triggeredAt: Date.now(),
          });
        }
        showToast(t.alarms.test10sDone);
      }
    }, 350);
  };

  const handleTestAlarm = (kind: 'start' | 'end') => {
    if (unlockAudioEngine()) {
      setAudioUnlocked(true);
    }
    const sampleBlock = todayBlocks[1] || todayBlocks[0];
    if (!sampleBlock) return;
    const nextBlock = todayBlocks[2];
    const nowHHMM = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;
    fireAlarmEvent({
      uid: `test-${kind}-${Date.now()}`,
      blockId: sampleBlock.id,
      blockTitle: sampleBlock.title,
      nextBlockTitle: nextBlock?.title,
      category: sampleBlock.category,
      kind,
      scheduledTime: nowHHMM,
      triggeredAt: Date.now(),
    });
  };

  const handleDismissAlarm = () => {
    stopRingingAlarm();
    setActiveAlarm(null);
  };

  const handleSnoozeAlarm = () => {
    if (!activeAlarm) return;
    stopRingingAlarm();
    snoozeQueueRef.current.push({
      triggerAt: Date.now() + 5 * 60 * 1000,
      event: activeAlarm,
    });
    setActiveAlarm(null);
    showToast(t.toasts.snoozed5);
  };

  const handleExportIcs = (onlyBlockId?: string) => {
    const icsContent = buildIcsCalendarFile(store, lang, onlyBlockId);
    const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = onlyBlockId
      ? `takt-alarm-${onlyBlockId}.ics`
      : 'takt-4month-start-finish-alarms.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t.toasts.icsDownloaded);
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(store, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `takt-full-backup-${getTodayStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast(t.toasts.backupExported);
  };

  const handleImportJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<TimetableStore>;
        if (!parsed || typeof parsed !== 'object' || !parsed.days) {
          throw new Error('Invalid format');
        }
        const nextStore: TimetableStore = {
          ...store,
          planTitle: parsed.planTitle || store.planTitle,
          planSubtitle: parsed.planSubtitle ?? store.planSubtitle,
          startDate: parsed.startDate || store.startDate,
          endDate: parsed.endDate || store.endDate,
          categoryNames: parsed.categoryNames
            ? { ...DEFAULT_CATEGORY_NAMES, ...parsed.categoryNames }
            : store.categoryNames,
          blocks:
            Array.isArray(parsed.blocks) && parsed.blocks.length > 0 ? parsed.blocks : store.blocks,
          customCommuteIdeas: Array.isArray(parsed.customCommuteIdeas)
            ? parsed.customCommuteIdeas
            : store.customCommuteIdeas,
          days: parsed.days,
          history: parsed.history || store.history,
          wakePreset: parsed.wakePreset === '07:30' ? '07:30' : store.wakePreset,
          alarms: parsed.alarms ? { ...store.alarms, ...parsed.alarms } : store.alarms,
        };
        setStore(nextStore);
        syncPlanIfSignedIn(nextStore);
        showToast(t.toasts.backupImported);
      } catch {
        showToast(t.toasts.invalidBackup);
      }
    };
    reader.readAsText(file);
  };

  const handleResetAll = () => {
    setConfirmDialog({
      title: t.dialogs.resetAllTitle,
      message: t.dialogs.resetAllMsg,
      confirmLabel: t.dialogs.resetAllConfirm,
      onConfirm: () => {
        setStore(DEFAULT_STORE);
        syncPlanIfSignedIn(DEFAULT_STORE);
        showToast(t.toasts.allReset);
      },
    });
  };

  const liveClockStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  const sidebarNavItems: Array<{
    id: AppView;
    label: string;
    icon: typeof ListChecks;
  }> = [
    { id: 'daily', label: t.nav.daily, icon: ListChecks },
    { id: 'calendar', label: t.nav.calendar, icon: Calendar },
    { id: 'history', label: t.nav.history, icon: History },
    { id: 'studio', label: t.nav.studio, icon: SlidersHorizontal },
    { id: 'alarms', label: t.nav.alarms, icon: Bell },
    { id: 'analytics', label: t.nav.analytics, icon: BarChart3 },
  ];

  const mobileTabItems: Array<{
    id: AppView;
    label: string;
    icon: typeof ListChecks;
  }> = [
    { id: 'daily', label: t.nav.mobileDaily, icon: ListChecks },
    { id: 'calendar', label: t.nav.mobileCalendar, icon: Calendar },
    { id: 'history', label: t.nav.mobileHistory, icon: History },
    { id: 'studio', label: t.nav.mobileStudio, icon: SlidersHorizontal },
    { id: 'alarms', label: t.nav.mobileAlarms, icon: Bell },
  ];

  const journeyBarPct = Math.round(
    (globalStats.selectedDayNumber / Math.max(1, globalStats.totalDays)) * 100
  );

  return (
    <div className="min-h-screen flex bg-[#EEF4FC] dark:bg-[#0A101D] ambient-canvas text-[#0F1B33] dark:text-[#F1F5FF] transition-colors">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-[#0F2656]/8 dark:border-white/[0.07] bg-white/95 dark:bg-[#0E1627]/95 backdrop-blur-xl z-30">
        {/* Brand Wordmark */}
        <div className="h-14 px-5 flex items-center justify-between border-b border-[#0F2656]/8 dark:border-white/[0.07]">
          <button
            type="button"
            onClick={() => setCurrentView('daily')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <img
              src="/icon.svg"
              alt="Takt"
              className="w-7 h-7 rounded-lg shrink-0"
              referrerPolicy="no-referrer"
            />
            <span className="text-lg font-extrabold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] whitespace-nowrap">
              Takt
            </span>
          </button>
          <span className="font-mono text-xs font-semibold text-[#52627E] dark:text-[#96A5C2] tabular-nums">
            {liveClockStr}
          </span>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {sidebarNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`w-full min-h-[42px] px-3.5 py-2 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-[#0B6EFD] text-white shadow-[0_6px_16px_-6px_rgba(11,110,253,0.65)]'
                    : 'text-[#52627E] dark:text-[#96A5C2] hover:text-[#0F1B33] dark:hover:text-white hover:bg-[#EFF5FF] dark:hover:bg-white/[0.05]'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Cloud Storage & Cycle Footer */}
        <div className="px-4 py-3.5 border-t border-[#0F2656]/8 dark:border-white/[0.07] space-y-3">
          {user ? (
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#12997A] dark:text-[#3FD6B0] flex items-center gap-1.5">
                  <Cloud className="w-3.5 h-3.5 shrink-0" />
                  <span>{t.header.cloudActive}</span>
                </p>
                <p className="text-xs text-[#52627E] dark:text-[#96A5C2] truncate mt-0.5">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignOutCloud}
                aria-label={t.header.signOut}
                title={t.header.signOut}
                className="min-w-[36px] min-h-[36px] rounded-xl text-[#52627E] hover:text-[#0F1B33] dark:text-[#96A5C2] dark:hover:text-white hover:bg-[#EFF5FF] dark:hover:bg-white/[0.07] flex items-center justify-center cursor-pointer shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleSignInCloud}
              className="w-full min-h-[40px] px-3 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>{t.header.syncToCloud}</span>
            </button>
          )}

          {/* 4-Month Progress Summary */}
          <div className="pt-2 border-t border-[#0F2656]/8 dark:border-white/[0.07] space-y-2">
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-[#52627E] dark:text-[#96A5C2]">{t.header.cycle}</span>
              <span className="font-mono font-bold tabular-nums text-[#0F1B33] dark:text-[#F1F5FF]">
                {t.header.day} {globalStats.selectedDayNumber}/{globalStats.totalDays}
              </span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E3ECF8] dark:bg-white/[0.09] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#0B6EFD]"
                style={{ width: `${journeyBarPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-[#52627E] dark:text-[#96A5C2] tabular-nums">
              <span>
                {t.header.streak} {globalStats.streak}d
              </span>
              <span>
                {t.header.logged} {globalStats.totalHoursLogged.toFixed(1)}h
              </span>
            </div>
          </div>

          <PWAInstallButton lang={lang} />
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 flex flex-col lg:pl-64 min-w-0">
        {/* Clean Minimal Sticky Header */}
        <header className="sticky top-0 z-20 h-[54px] bg-white/88 dark:bg-[#0E1627]/88 backdrop-blur-md border-b border-[#0F2656]/8 dark:border-white/[0.07] px-3.5 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setCurrentView('daily')}
              className="lg:hidden flex items-center gap-2 cursor-pointer shrink-0"
            >
              <img
                src="/icon.svg"
                alt="Takt"
                className="w-6 h-6 rounded-md"
                referrerPolicy="no-referrer"
              />
              <span className="text-base font-extrabold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] whitespace-nowrap">
                Takt
              </span>
            </button>

            <div className="hidden lg:flex items-center gap-2 text-xs text-[#52627E] dark:text-[#96A5C2] truncate">
              {store.alarms.masterEnabled && nextAlarmInfo ? (
                <button
                  type="button"
                  onClick={() => setCurrentView('alarms')}
                  className="hover:text-[#0B6EFD] dark:hover:text-[#7CC4FF] transition-colors cursor-pointer truncate tabular-nums"
                >
                  {t.header.nextAlarm}{' '}
                  <strong className="font-mono text-[#0B6EFD] dark:text-[#60A5FA]">
                    {nextAlarmInfo.timeStr}
                  </strong>{' '}
                  · {nextAlarmInfo.blockTitle} (
                  {nextAlarmInfo.kind === 'start' ? t.header.begins : t.header.finishes}{' '}
                  {t.header.inWord} <span className="font-mono">{nextAlarmInfo.countdownText}</span>)
                </button>
              ) : (
                <span className="font-mono tabular-nums">
                  {store.startDate} → {store.endDate}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* Instant EN / DE Bilingual Switcher */}
            <div
              role="group"
              aria-label="Language switcher"
              className="inline-flex p-0.5 rounded-xl bg-[#EFF4FC] dark:bg-[#0A101D] border border-[#0F2656]/10 dark:border-white/10"
            >
              {(['en', 'de'] as const).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => handleChangeLang(code)}
                  className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold uppercase tracking-wide transition-colors cursor-pointer ${
                    lang === code
                      ? 'bg-[#0B6EFD] text-white shadow-xs'
                      : 'text-[#52627E] dark:text-[#96A5C2] hover:text-[#0F1B33] dark:hover:text-white'
                  }`}
                >
                  {code}
                </button>
              ))}
            </div>

            <div className="lg:hidden">
              <PWAInstallButton lang={lang} compact />
            </div>

            <button
              type="button"
              onClick={() => setCurrentView('analytics')}
              aria-label={t.header.openAnalytics}
              title={t.header.openAnalytics}
              className={`lg:hidden min-w-[36px] min-h-[36px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer ${
                currentView === 'analytics'
                  ? 'border-[#0B6EFD] bg-[#DCEEFF] dark:bg-[#13294D] text-[#0B6EFD] dark:text-[#7CC4FF]'
                  : 'border-[#0F2656]/10 dark:border-white/10 bg-white dark:bg-[#131D31] text-[#0F1B33] dark:text-[#F1F5FF]'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleJumpToday}
              className="min-h-[36px] px-3 py-1 rounded-xl text-xs font-semibold bg-[#EFF5FF] hover:bg-[#DFECFF] dark:bg-[#131D31] dark:hover:bg-[#1B2945] border border-[#0B6EFD]/15 dark:border-white/10 text-[#0B6EFD] dark:text-[#7CC4FF] transition-colors cursor-pointer whitespace-nowrap"
            >
              {t.header.today}
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              aria-label={isDark ? t.header.switchLight : t.header.switchDark}
              className="min-w-[36px] min-h-[36px] rounded-xl bg-white hover:bg-[#EFF5FF] dark:bg-[#131D31] dark:hover:bg-[#1B2945] border border-[#0F2656]/10 dark:border-white/10 text-[#0F1B33] dark:text-[#F1F5FF] flex items-center justify-center transition-colors cursor-pointer"
            >
              {isDark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 pb-28 lg:pb-24">
          {currentView === 'daily' && (
            <DailyTimeline
              store={store}
              lang={lang}
              allDates={allDates}
              selectedDate={selectedDate}
              onSelectDate={setSelectedDate}
              blocks={selectedDayBlocks}
              commutePool={commutePool}
              dayCompletionMap={globalStats.dayCompletionMap}
              dayReflection={store.days[selectedDate]?.dayReflection || ''}
              onSaveReflection={handleSaveReflection}
              wakePreset={store.wakePreset}
              onChangeWakePreset={handleChangeWakePreset}
              masterAlarmsEnabled={store.alarms.masterEnabled}
              nowMinutes={nowMinutes}
              activeTimerBlockId={timer.active ? timer.blockId : null}
              activeTimerDateStr={timer.active ? timer.dateStr : null}
              onToggleComplete={(id, dateOverride) => handleToggleComplete(id, dateOverride)}
              onCompleteAllDay={handleCompleteAllDay}
              onResetDay={handleResetDay}
              onStartTimer={handleStartTimer}
              onToggleBlockAlarm={handleToggleBlockAlarm}
              onEditBlock={(b) => setEditTarget({ mode: 'edit-day', block: b })}
              onOpenNewBlock={() => setEditTarget({ mode: 'create' })}
              onOpenStudio={() => {
                setCurrentView('studio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onShuffleCommute={handleShuffleCommute}
              onSelectCommuteIdea={handleSelectCommuteIdea}
            />
          )}

          {currentView === 'calendar' && (
            <CalendarGrid
              lang={lang}
              allDates={allDates}
              blocksPerDay={store.blocks.length}
              selectedDate={selectedDate}
              dayCompletionMap={globalStats.dayCompletionMap}
              onOpenDate={(dStr) => {
                setSelectedDate(dStr);
                setCurrentView('daily');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {currentView === 'history' && (
            <HistoryArchive
              store={store}
              lang={lang}
              cloudConnected={Boolean(user)}
              userEmail={user?.email || null}
              onSignInCloud={handleSignInCloud}
              onOpenDate={(dStr) => {
                setSelectedDate(dStr);
                setCurrentView('daily');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            />
          )}

          {currentView === 'studio' && (
            <TimetableStudio
              store={store}
              lang={lang}
              onUpdatePlanMeta={handleUpdatePlanMeta}
              onOpenNewBlock={() => setEditTarget({ mode: 'create' })}
              onEditMasterBlock={(b) => setEditTarget({ mode: 'edit-master', block: b })}
              onDeleteMasterBlock={(id) => handleDeleteBlock(id, 'master')}
              onMoveBlock={handleMoveMasterBlock}
              onSortBlocksByTime={handleSortBlocksByTime}
              onResetMasterTemplate={handleResetMasterTemplate}
              onAddCommuteIdea={handleAddCommuteIdea}
              onDeleteCommuteIdea={handleDeleteCommuteIdea}
            />
          )}

          {currentView === 'alarms' && (
            <AlarmsPanel
              lang={lang}
              startDate={store.startDate}
              endDate={store.endDate}
              settings={store.alarms}
              blocks={todayBlocks}
              categoryNames={store.categoryNames}
              nextAlarm={nextAlarmInfo}
              notificationPermission={notifPerm}
              pushSynced={pushSynced}
              audioUnlocked={audioUnlocked}
              lockScreenTestCountdown={lockScreenTestCountdown}
              wakeLockSupported={wakeLockSupported}
              wakeLockActive={wakeLockActive}
              onUpdateSettings={handleUpdateAlarmSettings}
              onToggleBlockAlarm={handleToggleBlockAlarm}
              onRequestNotifications={handleRequestNotifications}
              onUnlockAudio={handleUnlockAudio}
              onStart10sLockScreenTest={handleStart10sLockScreenTest}
              onTestAlarm={handleTestAlarm}
              onExportIcs={handleExportIcs}
            />
          )}

          {currentView === 'analytics' && (
            <AnalyticsView
              lang={lang}
              stats={globalStats}
              categoryNames={store.categoryNames}
              startDate={store.startDate}
              endDate={store.endDate}
              onExportJson={handleExportJson}
              onImportJson={handleImportJson}
              onResetAll={handleResetAll}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar */}
      <nav
        aria-label="Primary mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-[#0E1627]/95 backdrop-blur-xl border-t border-[#0F2656]/8 dark:border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-5 h-[58px] items-center px-1">
          {mobileTabItems.map((item) => {
            const Icon = item.icon;
            const isActive = currentView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setCurrentView(item.id);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0B6EFD] dark:text-[#60A5FA]'
                    : 'text-[#64748B] dark:text-[#8E9EB8]'
                }`}
              >
                <Icon className={`w-5 h-5 ${isActive ? 'stroke-[2.3]' : 'stroke-[1.75]'}`} />
                <span className="text-[10px] font-semibold tracking-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Floating Focus Session Timer */}
      <FloatingTimerBar
        timer={timer}
        lang={lang}
        onToggle={() => setTimer((prev) => ({ ...prev, running: !prev.running }))}
        onAdd5={() => {
          setTimer((prev) => ({
            ...prev,
            totalSeconds: prev.totalSeconds + 300,
            remainingSeconds: prev.remainingSeconds + 300,
          }));
          showToast(t.toasts.added5m);
        }}
        onReset={() => {
          const base = selectedDayBlocks.find((b) => b.id === timer.blockId);
          const resetSecs = (base ? base.durationMins : 30) * 60;
          setTimer((prev) => ({
            ...prev,
            running: false,
            totalSeconds: resetSecs,
            remainingSeconds: resetSecs,
          }));
        }}
        onClose={() => setTimer((prev) => ({ ...prev, active: false, running: false }))}
      />

      {/* Ringing Alarm Modal */}
      <AlarmRingingModal
        alarm={activeAlarm}
        lang={lang}
        onDismiss={handleDismissAlarm}
        onSnooze={handleSnoozeAlarm}
        onStartFocusTimer={(blockId) => {
          setSelectedDate(todayStr);
          handleStartTimer(blockId);
        }}
        onMarkComplete={(blockId) => {
          handleToggleComplete(blockId, todayStr, true);
          showToast(t.toasts.markedArchived);
        }}
      />

      {/* Create / Edit Block Modal */}
      <EditBlockModal
        target={editTarget}
        lang={lang}
        dateStr={selectedDate}
        categoryNames={store.categoryNames}
        onClose={() => setEditTarget(null)}
        onSave={handleSaveBlockModal}
        onDelete={handleDeleteBlock}
      />

      {/* Confirmation Dialog */}
      {confirmDialog && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0A1326]/65 backdrop-blur-xs p-0 sm:p-4"
          onClick={() => setConfirmDialog(null)}
        >
          <div
            className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl surface-panel p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {confirmDialog.title}
            </h3>
            <p className="mt-2 text-sm text-[#52627E] dark:text-[#96A5C2] leading-relaxed">
              {confirmDialog.message}
            </p>
            <div className="mt-6 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold bg-[#EFF5FF] dark:bg-white/[0.06] text-[#0F1B33] dark:text-[#F1F5FF] cursor-pointer"
              >
                {t.dialogs.cancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  confirmDialog.onConfirm();
                  setConfirmDialog(null);
                }}
                className="min-h-[42px] px-4 rounded-xl text-xs font-semibold bg-[#EF4747] hover:bg-[#DC3A3A] text-white cursor-pointer"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          key={toast.id}
          role="status"
          aria-live="polite"
          className="fixed top-16 right-4 sm:right-6 z-50 px-4 py-2.5 rounded-xl bg-[#0F1B33] dark:bg-white text-white dark:text-[#0F1B33] text-xs sm:text-sm font-semibold shadow-xl"
        >
          {toast.message}
        </div>
      )}

      <OfflineIndicator lang={lang} />
    </div>
  );
}
