import type {
  AlarmSettings,
  AlarmSoundProfile,
  Language,
  ResolvedBlock,
} from '../types/timetable';

let sharedAudioCtx: AudioContext | null = null;
let alarmLoopInterval: number | null = null;
let activeHtmlAudio: HTMLAudioElement | null = null;
let silentKeepAliveAudio: HTMLAudioElement | null = null;
let audioUnlockedState = false;

const wavCache = new Map<string, string>();
let silentWavUrl: string | null = null;

type MelodiesMap = Record<
  AlarmSoundProfile,
  Record<
    'start' | 'end' | 'prewarning',
    { notes: number[]; wave: OscillatorType; step: number; dur: number; gain: number }
  >
>;

const MELODIES: MelodiesMap = {
  marimba: {
    start: { notes: [440, 554.37, 659.25], wave: 'triangle', step: 0.14, dur: 0.42, gain: 0.34 },
    end: { notes: [659.25, 587.33, 523.25, 783.99], wave: 'sine', step: 0.15, dur: 0.55, gain: 0.34 },
    prewarning: { notes: [523.25, 523.25], wave: 'sine', step: 0.18, dur: 0.24, gain: 0.22 },
  },
  bell: {
    start: { notes: [587.33, 880], wave: 'sine', step: 0.22, dur: 0.9, gain: 0.32 },
    end: { notes: [880, 659.25, 523.25], wave: 'sine', step: 0.24, dur: 1.0, gain: 0.32 },
    prewarning: { notes: [783.99], wave: 'sine', step: 0.2, dur: 0.65, gain: 0.24 },
  },
  pulse: {
    start: { notes: [392, 493.88, 587.33, 783.99], wave: 'sine', step: 0.11, dur: 0.3, gain: 0.3 },
    end: { notes: [783.99, 659.25, 523.25], wave: 'triangle', step: 0.16, dur: 0.45, gain: 0.3 },
    prewarning: { notes: [493.88, 587.33], wave: 'sine', step: 0.14, dur: 0.25, gain: 0.22 },
  },
  classic: {
    start: { notes: [880, 880, 1046.5], wave: 'square', step: 0.13, dur: 0.12, gain: 0.22 },
    end: { notes: [1046.5, 880, 1046.5, 880], wave: 'square', step: 0.14, dur: 0.13, gain: 0.22 },
    prewarning: { notes: [783.99, 783.99], wave: 'square', step: 0.16, dur: 0.1, gain: 0.18 },
  },
};

function encodeWavFromSamples(samples: Float32Array, sampleRate: number): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // Mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, samples.length * 2, true);

  let offset = 44;
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }

  let binary = '';
  const bytes = new Uint8Array(buffer);
  const chunkSize = 8192;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

function getOrBuildSilentWav(): string {
  if (silentWavUrl) return silentWavUrl;
  const sampleRate = 8000;
  const samples = new Float32Array(sampleRate); // 1 second near-silent
  for (let i = 0; i < samples.length; i++) {
    samples[i] = Math.sin((2 * Math.PI * 60 * i) / sampleRate) * 0.0002;
  }
  silentWavUrl = encodeWavFromSamples(samples, sampleRate);
  return silentWavUrl;
}

function getOrBuildMelodyWav(
  profile: AlarmSoundProfile,
  kind: 'start' | 'end' | 'prewarning' | 'timer'
): string {
  const mappedKind = kind === 'timer' ? 'end' : kind;
  const cacheKey = `${profile}:${mappedKind}`;
  const cached = wavCache.get(cacheKey);
  if (cached) return cached;

  const spec = MELODIES[profile][mappedKind];
  const sampleRate = 22050;
  const totalDurationSec = (spec.notes.length - 1) * spec.step + spec.dur + 0.15;
  const totalSamples = Math.ceil(totalDurationSec * sampleRate);
  const samples = new Float32Array(totalSamples);

  spec.notes.forEach((freq, idx) => {
    const startSample = Math.floor(idx * spec.step * sampleRate);
    const durSamples = Math.floor(spec.dur * sampleRate);

    for (let j = 0; j < durSamples && startSample + j < totalSamples; j++) {
      const t = j / sampleRate;
      const phase = 2 * Math.PI * freq * t;
      let raw = 0;
      if (spec.wave === 'sine') {
        raw = Math.sin(phase);
      } else if (spec.wave === 'triangle') {
        raw = (2 / Math.PI) * Math.asin(Math.sin(phase));
      } else {
        raw = Math.sin(phase) >= 0 ? 0.8 : -0.8;
      }

      // Smooth attack & exponential decay
      const attack = Math.min(1, t / 0.015);
      const decay = Math.exp((-3.5 * t) / spec.dur);
      samples[startSample + j] += raw * spec.gain * attack * decay;
    }
  });

  const url = encodeWavFromSamples(samples, sampleRate);
  wavCache.set(cacheKey, url);
  return url;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function isAudioEngineUnlocked(): boolean {
  return audioUnlockedState;
}

export function unlockAudioEngine(): boolean {
  const ctx = getAudioContext();
  if (ctx) {
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, ctx.currentTime);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.02);
      audioUnlockedState = true;
    } catch {
      // Ignore WebAudio error
    }
  }

  // Also prime an HTML5 Audio element so mobile OS allows background speaker output
  if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
    try {
      if (!activeHtmlAudio) {
        activeHtmlAudio = new Audio(getOrBuildSilentWav());
        activeHtmlAudio.preload = 'auto';
      }
      activeHtmlAudio.volume = 0.01;
      const playPromise = activeHtmlAudio.play();
      if (playPromise) {
        playPromise
          .then(() => {
            if (activeHtmlAudio) {
              activeHtmlAudio.pause();
              activeHtmlAudio.currentTime = 0;
              activeHtmlAudio.volume = 1.0;
            }
            audioUnlockedState = true;
          })
          .catch(() => {});
      }
    } catch {
      // Ignore
    }
  }

  return audioUnlockedState;
}

export function setBackgroundAudioKeepAlive(
  enabled: boolean,
  currentTaskLabel?: string
): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  try {
    if (!enabled) {
      if (silentKeepAliveAudio) {
        silentKeepAliveAudio.pause();
        silentKeepAliveAudio = null;
      }
      return;
    }
    if (!silentKeepAliveAudio) {
      silentKeepAliveAudio = new Audio(getOrBuildSilentWav());
      silentKeepAliveAudio.loop = true;
      silentKeepAliveAudio.volume = 0.02;
    }
    silentKeepAliveAudio.play().catch(() => {});
    if ('mediaSession' in navigator && currentTaskLabel) {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTaskLabel,
        artist: 'Takt 4-Month Timetable',
        album: 'Active Alarm Watch',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
    }
  } catch {
    // Ignore
  }
}

export function playToneSequence(
  profile: AlarmSoundProfile,
  kind: 'start' | 'end' | 'prewarning' | 'timer'
): void {
  // 1. Play HTML5 Audio WAV stream (works best on locked mobile screens & uses media speaker channel)
  if (typeof window !== 'undefined' && typeof Audio !== 'undefined') {
    try {
      const wavDataUrl = getOrBuildMelodyWav(profile, kind);
      if (!activeHtmlAudio) {
        activeHtmlAudio = new Audio();
      }
      activeHtmlAudio.src = wavDataUrl;
      activeHtmlAudio.volume = 1.0;
      activeHtmlAudio.currentTime = 0;
      activeHtmlAudio.play().catch(() => {});
    } catch {
      // Fallback to WebAudio below
    }
  }

  // 2. Also play WebAudio oscillator sequence for crisp desktop/foreground harmonics
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const mappedKind = kind === 'timer' ? 'end' : kind;
  const spec = MELODIES[profile][mappedKind];

  spec.notes.forEach((freq, idx) => {
    const startAt = now + idx * spec.step;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = spec.wave;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(spec.gain, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + spec.dur);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + spec.dur + 0.04);
  });
}

export function startRingingAlarm(
  profile: AlarmSoundProfile,
  kind: 'start' | 'end' | 'prewarning' | 'timer',
  vibrateEnabled: boolean,
  labelForLockScreen?: string,
  onDismissFromLockScreen?: () => void
): void {
  stopRingingAlarm();

  if (typeof navigator !== 'undefined' && 'mediaSession' in navigator) {
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: labelForLockScreen || 'Takt Timetable Alarm',
        artist: kind === 'start' ? 'Task Begins Now' : 'Task Finished',
        album: 'Takt 4-Month Study Plan',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        ],
      });
      if (onDismissFromLockScreen) {
        navigator.mediaSession.setActionHandler('pause', () => onDismissFromLockScreen());
        navigator.mediaSession.setActionHandler('stop', () => onDismissFromLockScreen());
      }
    } catch {
      // Ignore MediaSession errors
    }
  }

  const triggerOnce = () => {
    playToneSequence(profile, kind);
    if (vibrateEnabled && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(
          kind === 'start' ? [280, 110, 280, 110, 360] : [360, 130, 360, 130, 450]
        );
      } catch {
        // Ignore vibrate restrictions
      }
    }
  };

  triggerOnce();

  // Repeat alarm chime every 2.8 seconds up to 9 cycles (~25s) unless dismissed earlier
  let repeats = 0;
  alarmLoopInterval = window.setInterval(() => {
    repeats += 1;
    if (repeats >= 9) {
      stopRingingAlarm();
      return;
    }
    triggerOnce();
  }, 2800);
}

export function stopRingingAlarm(): void {
  if (alarmLoopInterval !== null) {
    window.clearInterval(alarmLoopInterval);
    alarmLoopInterval = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.pause();
      activeHtmlAudio.currentTime = 0;
    } catch {
      // Ignore
    }
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function requestSystemNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

export async function sendSystemNotification(
  title: string,
  body: string,
  tag: string
): Promise<boolean> {
  if (typeof window === 'undefined' || !('Notification' in window)) return false;
  if (Notification.permission !== 'granted') return false;

  const vibratePattern = [320, 120, 320, 120, 420];

  try {
    if ('serviceWorker' in navigator) {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ||
        (await navigator.serviceWorker.ready.catch(() => undefined));
      if (reg && 'showNotification' in reg) {
        const swOptions: NotificationOptions & {
          renotify?: boolean;
          vibrate?: number[];
        } = {
          body,
          icon: '/pwa-192x192.png',
          badge: '/pwa-192x192.png',
          tag,
          renotify: true,
          requireInteraction: true,
          vibrate: vibratePattern,
        };
        await reg.showNotification(title, swOptions);
        return true;
      }
    }
    new Notification(title, {
      body,
      icon: '/pwa-192x192.png',
      tag,
    });
    return true;
  } catch {
    try {
      new Notification(title, {
        body,
        icon: '/pwa-192x192.png',
        tag,
      });
      return true;
    } catch {
      return false;
    }
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export async function getOrSubscribeWebPush(): Promise<PushSubscription | null> {
  if (
    typeof window === 'undefined' ||
    !('serviceWorker' in navigator) ||
    !('PushManager' in window)
  ) {
    return null;
  }
  if (Notification.permission !== 'granted') {
    return null;
  }

  try {
    const reg = await navigator.serviceWorker.ready;
    const existing = await reg.pushManager.getSubscription();
    if (existing) {
      return existing;
    }

    const resp = await fetch('/api/push/vapid-public-key');
    if (!resp.ok) return null;
    const data = (await resp.json()) as { publicKey?: string };
    if (!data.publicKey) return null;

    const convertedKey = urlBase64ToUint8Array(data.publicKey);
    const created = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: convertedKey.buffer as ArrayBuffer,
    });
    return created;
  } catch {
    return null;
  }
}

export async function syncScheduleWithPushServer(params: {
  blocks: ResolvedBlock[];
  alarms: AlarmSettings;
  lang: Language;
}): Promise<boolean> {
  try {
    const subscription = await getOrSubscribeWebPush();
    if (!subscription) return false;

    const resp = await fetch('/api/push/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        timezoneOffsetMinutes: new Date().getTimezoneOffset(),
        lang: params.lang,
        alarms: {
          masterEnabled: params.alarms.masterEnabled,
          startAlarmsEnabled: params.alarms.startAlarmsEnabled,
          endAlarmsEnabled: params.alarms.endAlarmsEnabled,
          preWarningMinutes: params.alarms.preWarningMinutes,
        },
        blocks: params.blocks.map((b) => ({
          id: b.id,
          title: b.title,
          start: b.start,
          end: b.end,
          category: b.category,
          alarmMuted: b.alarmMuted,
        })),
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function triggerServerDelayedPushTest(params: {
  delaySeconds: number;
  lang: Language;
  blockTitle: string;
}): Promise<boolean> {
  try {
    const subscription = await getOrSubscribeWebPush();
    if (!subscription) return false;

    const resp = await fetch('/api/push/test-delayed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        delaySeconds: params.delaySeconds,
        lang: params.lang,
        blockTitle: params.blockTitle,
      }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export function buildGoogleCalendarTemplateUrl(params: {
  block: ResolvedBlock;
  startDateStr: string;
  endDateStr: string;
  lang: Language;
}): string {
  const { block, startDateStr, endDateStr, lang } = params;
  const dateCompact = startDateStr.replace(/-/g, '');
  const untilCompact = endDateStr.replace(/-/g, '') + 'T235959Z';
  const startCompact = block.start.replace(':', '') + '00';
  const endCompact = block.end.replace(':', '') + '00';

  const title = `⏰ ${block.title} (${block.start}–${block.end})`;
  const details =
    lang === 'de'
      ? `${block.desc}\n\nTakt 4-Monats-Stundenplan: Start um ${block.start}, Ende um ${block.end}.`
      : `${block.desc}\n\nTakt 4-Month Timetable: Begins at ${block.start}, Finishes at ${block.end}.`;

  const query = new URLSearchParams({
    action: 'TEMPLATE',
    text: title,
    dates: `${dateCompact}T${startCompact}/${dateCompact}T${endCompact}`,
    details,
    recur: `RRULE:FREQ=DAILY;UNTIL=${untilCompact}`,
  });

  return `https://calendar.google.com/calendar/render?${query.toString()}`;
}
