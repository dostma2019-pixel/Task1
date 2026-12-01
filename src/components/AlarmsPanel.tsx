import React from 'react';
import {
  AlarmClock,
  Bell,
  BellOff,
  BellRing,
  CalendarPlus,
  CheckCircle2,
  ExternalLink,
  Radio,
  Smartphone,
  Timer,
  Volume2,
} from 'lucide-react';
import { CATEGORIES } from '../data/schedule';
import { UI_TEXT, getLocalizedCategoryName } from '../i18n/translations';
import type {
  AlarmSettings,
  AlarmSoundProfile,
  CategoryKey,
  Language,
  ResolvedBlock,
} from '../types/timetable';
import { buildGoogleCalendarTemplateUrl } from '../utils/alarmEngine';
import { PWAInstallButton } from './PWAInstallButton';

interface NextAlarmInfo {
  blockTitle: string;
  kind: 'start' | 'end';
  timeStr: string;
  countdownText: string;
}

interface AlarmsPanelProps {
  lang: Language;
  startDate: string;
  endDate: string;
  settings: AlarmSettings;
  blocks: ResolvedBlock[];
  categoryNames: Record<CategoryKey, string>;
  nextAlarm: NextAlarmInfo | null;
  notificationPermission: NotificationPermission | 'unsupported';
  pushSynced: boolean;
  audioUnlocked: boolean;
  lockScreenTestCountdown: number | null;
  wakeLockSupported: boolean;
  wakeLockActive: boolean;
  onUpdateSettings: (patch: Partial<AlarmSettings>) => void;
  onToggleBlockAlarm: (blockId: string) => void;
  onRequestNotifications: () => void;
  onUnlockAudio: () => void;
  onStart10sLockScreenTest: () => void;
  onTestAlarm: (kind: 'start' | 'end') => void;
  onExportIcs: (onlyBlockId?: string) => void;
}

const SOUND_IDS: AlarmSoundProfile[] = ['marimba', 'bell', 'pulse', 'classic'];

export const AlarmsPanel: React.FC<AlarmsPanelProps> = ({
  lang,
  startDate,
  endDate,
  settings,
  blocks,
  categoryNames,
  nextAlarm,
  notificationPermission,
  pushSynced,
  audioUnlocked,
  lockScreenTestCountdown,
  wakeLockSupported,
  wakeLockActive,
  onUpdateSettings,
  onToggleBlockAlarm,
  onRequestNotifications,
  onUnlockAudio,
  onStart10sLockScreenTest,
  onTestAlarm,
  onExportIcs,
}) => {
  const t = UI_TEXT[lang].alarms;
  const activeBlockCount = blocks.filter((b) => !b.alarmMuted).length;

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA]">{t.kicker}</p>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#0F1B33] dark:text-[#F1F5FF] mt-1">
          {t.title}
        </h1>
        <p className="text-sm text-[#52627E] dark:text-[#96A5C2] mt-1">{t.subtitle}</p>
      </div>

      {/* Next Scheduled Alarm Royal Hero + Instant & 10-Second Lock-Screen Tests */}
      <section className="surface-royal-hero rounded-3xl p-5 sm:p-6 text-white space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-12 h-12 rounded-2xl bg-white/18 text-white flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xs font-medium text-white/80">
                  {settings.masterEnabled ? t.nextScheduled : t.paused}
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                    pushSynced
                      ? 'bg-[#12997A]/90 text-white'
                      : 'bg-white/18 text-white/95'
                  }`}
                >
                  <Radio className="w-3 h-3" />
                  <span>
                    {pushSynced
                      ? t.pushSyncedBadge(activeBlockCount)
                      : t.pushNotArmedBadge}
                  </span>
                </span>
              </div>

              {settings.masterEnabled && nextAlarm ? (
                <>
                  <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white mt-1">
                    {nextAlarm.timeStr} · {nextAlarm.blockTitle}{' '}
                    <span className="text-sm font-medium text-white/80">
                      ({nextAlarm.kind === 'start' ? t.begins : t.finishes})
                    </span>
                  </h2>
                  <p className="text-xs font-mono text-[#B9F6CA] tabular-nums mt-1">
                    {t.ringsIn} {nextAlarm.countdownText}
                  </p>
                </>
              ) : (
                <h2 className="text-base font-bold text-white mt-1">
                  {settings.masterEnabled ? t.allCompletedToday : t.turnOnMaster}
                </h2>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onTestAlarm('start')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold bg-white/18 hover:bg-white/28 text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Volume2 className="w-4 h-4" />
              <span>{t.testStart}</span>
            </button>
            <button
              type="button"
              onClick={() => onTestAlarm('end')}
              className="min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-bold bg-white hover:bg-[#F0F6FF] text-[#0B6EFD] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
            >
              <Volume2 className="w-4 h-4" />
              <span>{t.testFinish}</span>
            </button>
          </div>
        </div>

        {/* 10-Second Lock-Screen Verification Banner */}
        <div className="pt-3 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-white/90">
            <Timer className="w-4 h-4 text-[#B9F6CA] shrink-0" />
            <span>
              {lockScreenTestCountdown !== null
                ? t.test10sArmed(lockScreenTestCountdown)
                : lang === 'de'
                  ? 'Teste den Wecker bei gesperrtem Display: Tippe rechts und sperre sofort dein Handy.'
                  : 'Verify alarms with your screen off: Tap right, then immediately lock your phone.'}
            </span>
          </div>

          <button
            type="button"
            onClick={onStart10sLockScreenTest}
            disabled={lockScreenTestCountdown !== null}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 transition-all cursor-pointer shrink-0 ${
              lockScreenTestCountdown !== null
                ? 'bg-[#FF5A5F] text-white animate-pulse shadow-lg'
                : 'bg-[#FF5A5F] hover:bg-[#E9484D] text-white shadow-md'
            }`}
          >
            <BellRing className="w-4 h-4" />
            <span className="font-mono">
              {lockScreenTestCountdown !== null
                ? t.test10sArmed(lockScreenTestCountdown)
                : t.test10sBtn}
            </span>
          </button>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Alarm Rules & Sound */}
        <section className="lg:col-span-7 surface-panel rounded-3xl p-5 sm:p-6 space-y-6">
          <div>
            <h3 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.behaviorTitle}
            </h3>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">{t.behaviorDesc}</p>
          </div>

          <div className="divide-y divide-[#0F2656]/7 dark:divide-white/7">
            {[
              {
                key: 'masterEnabled' as const,
                title: t.masterTitle,
                desc: t.masterDesc,
                checked: settings.masterEnabled,
                onChange: (v: boolean) => onUpdateSettings({ masterEnabled: v }),
              },
              {
                key: 'startAlarmsEnabled' as const,
                title: t.startTitle,
                desc: t.startDesc,
                checked: settings.startAlarmsEnabled,
                onChange: (v: boolean) => onUpdateSettings({ startAlarmsEnabled: v }),
              },
              {
                key: 'endAlarmsEnabled' as const,
                title: t.endTitle,
                desc: t.endDesc,
                checked: settings.endAlarmsEnabled,
                onChange: (v: boolean) => onUpdateSettings({ endAlarmsEnabled: v }),
              },
              {
                key: 'preWarningMinutes' as const,
                title: t.preTitle,
                desc: t.preDesc,
                checked: settings.preWarningMinutes === 5,
                onChange: (v: boolean) => onUpdateSettings({ preWarningMinutes: v ? 5 : 0 }),
              },
              {
                key: 'vibrateEnabled' as const,
                title: t.vibrateTitle,
                desc: t.vibrateDesc,
                checked: settings.vibrateEnabled,
                onChange: (v: boolean) => onUpdateSettings({ vibrateEnabled: v }),
              },
              {
                key: 'keepAwakeEnabled' as const,
                title: t.awakeTitle,
                desc:
                  wakeLockSupported && wakeLockActive
                    ? t.awakeActiveDesc
                    : t.awakeDesc,
                checked: settings.keepAwakeEnabled,
                onChange: (v: boolean) => onUpdateSettings({ keepAwakeEnabled: v }),
              },
            ].map((item) => (
              <div
                key={item.key}
                className="py-3.5 first:pt-0 last:pb-0 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#0F1B33] dark:text-[#F1F5FF]">
                    {item.title}
                  </p>
                  <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">{item.desc}</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={item.checked}
                  aria-label={item.title}
                  onClick={() => item.onChange(!item.checked)}
                  className={`relative inline-flex h-8 w-13 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    item.checked ? 'bg-[#0B6EFD]' : 'bg-[#D6E1F2] dark:bg-white/15'
                  }`}
                >
                  <span
                    className={`inline-block h-6 w-6 rounded-full bg-white shadow-xs transition-transform ${
                      item.checked ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>

          <div className="pt-4 border-t border-[#0F2656]/8 dark:border-white/8">
            <h4 className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF] mb-3">
              {t.alarmTone}
            </h4>
            <div className="grid grid-cols-2 gap-2.5">
              {SOUND_IDS.map((id) => {
                const prof = t.tones[id];
                const isSelected = settings.soundProfile === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => onUpdateSettings({ soundProfile: id })}
                    className={`text-left p-3.5 rounded-2xl border transition-colors cursor-pointer min-h-[48px] ${
                      isSelected
                        ? 'border-[#0B6EFD] bg-[#EFF6FF] dark:bg-[#13294D]'
                        : 'border-[#0F2656]/10 dark:border-white/10 hover:bg-[#F3F7FE] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                      {prof.label}
                    </p>
                    <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">{prof.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3-Step Phone Alarm Readiness, Web Push & Native Calendar Alarms */}
        <div className="lg:col-span-5 space-y-5">
          <section className="surface-panel rounded-3xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#DCEEFF] dark:bg-[#122745] text-[#0B6EFD] dark:text-[#7CC4FF] flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
                  {t.installTitle}
                </h3>
                <p className="text-xs text-[#52627E] dark:text-[#96A5C2]">{t.installDesc}</p>
              </div>
            </div>

            <div className="space-y-2.5 pt-1">
              <PWAInstallButton lang={lang} />

              {/* Step 1: Background Push & System Notification Permission */}
              <button
                type="button"
                onClick={onRequestNotifications}
                className={`w-full min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  notificationPermission === 'granted'
                    ? 'border-[#12997A]/30 bg-[#E6FAF5] dark:bg-[#0D2E27] text-[#0E7A61] dark:text-[#4AE3C0]'
                    : 'border-[#0B6EFD]/25 bg-[#EFF5FF] hover:bg-[#DCEBFF] dark:bg-[#13294D] text-[#0B6EFD] dark:text-[#7CC4FF]'
                }`}
              >
                {notificationPermission === 'granted' ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.notifEnabled}</span>
                  </>
                ) : notificationPermission === 'denied' ? (
                  <span>{t.notifDenied}</span>
                ) : notificationPermission === 'unsupported' ? (
                  <span>{t.notifUnsupported}</span>
                ) : (
                  <>
                    <Bell className="w-4 h-4 shrink-0" />
                    <span>{t.notifEnable}</span>
                  </>
                )}
              </button>

              {/* Step 2: Unlock Phone Speaker & Background Audio */}
              <button
                type="button"
                onClick={onUnlockAudio}
                className={`w-full min-h-[44px] px-4 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                  audioUnlocked
                    ? 'border-[#12997A]/30 bg-[#E6FAF5] dark:bg-[#0D2E27] text-[#0E7A61] dark:text-[#4AE3C0]'
                    : 'border-[#0F2656]/12 dark:border-white/12 bg-[#F3F7FE] hover:bg-[#E4EEFD] dark:bg-white/[0.06] text-[#0F1B33] dark:text-[#F1F5FF]'
                }`}
              >
                {audioUnlocked ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>{t.audioUnlockedBadge}</span>
                  </>
                ) : (
                  <>
                    <Volume2 className="w-4 h-4 shrink-0" />
                    <span>{t.unlockAudioBtn}</span>
                  </>
                )}
              </button>
            </div>

            {/* Step 3: Native Phone Calendar & Clock Export */}
            <div className="pt-4 border-t border-[#0F2656]/8 dark:border-white/8 space-y-3">
              <div>
                <h4 className="text-sm font-bold text-[#0F1B33] dark:text-[#F1F5FF]">{t.icsTitle}</h4>
                <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-1 leading-relaxed">
                  {t.icsDesc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onExportIcs()}
                className="w-full min-h-[44px] px-4 rounded-xl bg-[#0B6EFD] hover:bg-[#095AD4] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
              >
                <CalendarPlus className="w-4 h-4 shrink-0" />
                <span>{t.icsCta}</span>
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Per-Block Alarm Schedule + Direct Google Calendar & Phone Clock Actions */}
      <section className="surface-panel rounded-3xl overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-[#0F2656]/8 dark:border-white/8 flex items-baseline justify-between gap-4">
          <div>
            <h3 className="text-lg font-bold text-[#0F1B33] dark:text-[#F1F5FF]">
              {t.blockScheduleTitle}
            </h3>
            <p className="text-xs text-[#52627E] dark:text-[#96A5C2] mt-0.5">
              {t.blockScheduleDesc}
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[#0B6EFD] dark:text-[#60A5FA] tabular-nums whitespace-nowrap">
            {t.activeOf(activeBlockCount, blocks.length)}
          </span>
        </div>

        <div className="divide-y divide-[#0F2656]/7 dark:divide-white/6">
          {blocks.map((block) => {
            const cat = CATEGORIES[block.category] || CATEGORIES.german;
            const catLabel = getLocalizedCategoryName(
              block.category,
              categoryNames[block.category],
              cat.defaultLabel,
              lang
            );
            const isMuted = block.alarmMuted;
            const googleCalUrl = buildGoogleCalendarTemplateUrl({
              block,
              startDateStr: startDate,
              endDateStr: endDate,
              lang,
            });

            return (
              <div
                key={block.id}
                className="px-5 sm:px-6 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F3F7FE] dark:hover:bg-white/[0.03] transition-colors"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${cat.dotColor}`} />
                  <div className="min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        isMuted
                          ? 'text-[#94A3B8] dark:text-[#5B6D8C]'
                          : 'text-[#0F1B33] dark:text-[#F1F5FF]'
                      }`}
                    >
                      {block.title}
                    </p>
                    <p className="text-xs font-mono text-[#52627E] dark:text-[#96A5C2] tabular-nums">
                      {t.startWord} {block.start} · {t.finishWord} {block.end} · {catLabel}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <a
                    href={googleCalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#0F2656]/10 dark:border-white/10 bg-white dark:bg-[#131D31] hover:bg-[#EFF5FF] dark:hover:bg-[#1B2945] text-[#0F1B33] dark:text-[#F1F5FF] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#0B6EFD] dark:text-[#7CC4FF]" />
                    <span>{t.googleCalBtn}</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => onExportIcs(block.id)}
                    className="min-h-[40px] px-2.5 py-1.5 rounded-xl text-xs font-semibold border border-[#0F2656]/10 dark:border-white/10 bg-white dark:bg-[#131D31] hover:bg-[#EFF5FF] dark:hover:bg-[#1B2945] text-[#0F1B33] dark:text-[#F1F5FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <AlarmClock className="w-3.5 h-3.5 text-[#0B6EFD] dark:text-[#7CC4FF]" />
                    <span>{t.phoneClockBtn}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleBlockAlarm(block.id)}
                    className={`min-h-[40px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isMuted
                        ? 'bg-[#EDF2F7] dark:bg-white/[0.05] text-[#64748B] dark:text-[#6B7E9E]'
                        : 'bg-[#DCEEFF] dark:bg-[#13294D] text-[#0B6EFD] dark:text-[#7CC4FF]'
                    }`}
                  >
                    {isMuted ? (
                      <>
                        <BellOff className="w-3.5 h-3.5" />
                        <span>{t.muted}</span>
                      </>
                    ) : (
                      <>
                        <Bell className="w-3.5 h-3.5" />
                        <span>{t.active}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
