import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as webpushModule from 'web-push';
import type { PushSubscription } from 'web-push';

const webpush = (webpushModule as unknown as { default?: typeof webpushModule }).default || webpushModule;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VAPID_FILE = path.resolve(__dirname, '.vapid-keys.json');
const SUBS_FILE = path.resolve(__dirname, '.push-schedules.json');

interface VapidKeyPair {
  publicKey: string;
  privateKey: string;
}

interface SyncedBlockItem {
  id: string;
  title: string;
  start: string;
  end: string;
  category: string;
  alarmMuted: boolean;
}

interface SyncedAlarmSettings {
  masterEnabled: boolean;
  startAlarmsEnabled: boolean;
  endAlarmsEnabled: boolean;
  preWarningMinutes: 0 | 5;
}

interface StoredDeviceSchedule {
  subscription: PushSubscription;
  timezoneOffsetMinutes: number;
  lang: 'en' | 'de';
  alarms: SyncedAlarmSettings;
  blocks: SyncedBlockItem[];
  updatedAt: number;
}

function loadOrCreateVapidKeys(): VapidKeyPair {
  try {
    if (fs.existsSync(VAPID_FILE)) {
      const raw = JSON.parse(fs.readFileSync(VAPID_FILE, 'utf-8')) as VapidKeyPair;
      if (raw.publicKey && raw.privateKey) {
        return raw;
      }
    }
  } catch {
    // Generate new pair
  }
  const generated = webpush.generateVAPIDKeys();
  const keys: VapidKeyPair = {
    publicKey: generated.publicKey,
    privateKey: generated.privateKey,
  };
  try {
    fs.writeFileSync(VAPID_FILE, JSON.stringify(keys, null, 2), 'utf-8');
  } catch {
    // Ignore write failure in read-only containers
  }
  return keys;
}

const vapidKeys = loadOrCreateVapidKeys();
webpush.setVapidDetails(
  'mailto:alarms@takt-timetable.app',
  vapidKeys.publicKey,
  vapidKeys.privateKey
);

const deviceRegistry = new Map<string, StoredDeviceSchedule>();
const firedPushKeys = new Set<string>();

function loadPersistedSchedules(): void {
  try {
    if (fs.existsSync(SUBS_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(SUBS_FILE, 'utf-8')) as Record<
        string,
        StoredDeviceSchedule
      >;
      Object.entries(parsed).forEach(([endpoint, rec]) => {
        if (rec && rec.subscription && rec.subscription.endpoint) {
          deviceRegistry.set(endpoint, rec);
        }
      });
    }
  } catch {
    // Ignore corrupt file
  }
}

function savePersistedSchedules(): void {
  try {
    const obj: Record<string, StoredDeviceSchedule> = {};
    deviceRegistry.forEach((val, key) => {
      obj[key] = val;
    });
    fs.writeFileSync(SUBS_FILE, JSON.stringify(obj, null, 2), 'utf-8');
  } catch {
    // Ignore write errors
  }
}

loadPersistedSchedules();

function timeToMins(t: string): number {
  const [h, m] = t.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

async function sendWebPushNotification(
  sub: PushSubscription,
  payload: {
    title: string;
    body: string;
    tag: string;
    kind: 'start' | 'end' | 'prewarning' | 'test';
    blockId?: string;
    blockTitle?: string;
    scheduledTime?: string;
  }
): Promise<boolean> {
  try {
    await webpush.sendNotification(sub, JSON.stringify(payload), {
      TTL: 120,
      urgency: 'high',
    });
    return true;
  } catch (err: unknown) {
    const statusCode = (err as { statusCode?: number })?.statusCode;
    if (statusCode === 404 || statusCode === 410) {
      deviceRegistry.delete(sub.endpoint);
      savePersistedSchedules();
    }
    return false;
  }
}

// Background loop checking every 10 seconds to dispatch due start / finish / pre-warning push notifications
setInterval(() => {
  const utcNowMs = Date.now();

  // Keep firedPushKeys bounded
  if (firedPushKeys.size > 4000) {
    firedPushKeys.clear();
  }

  deviceRegistry.forEach((device, endpoint) => {
    if (!device.alarms?.masterEnabled || !Array.isArray(device.blocks)) return;

    // Client's Date.getTimezoneOffset() returns (UTC - Local) in minutes (e.g. -60 for UTC+1)
    const clientLocalMs = utcNowMs - (device.timezoneOffsetMinutes || 0) * 60 * 1000;
    const clientDate = new Date(clientLocalMs);

    const yyyy = clientDate.getUTCFullYear();
    const mm = String(clientDate.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(clientDate.getUTCDate()).padStart(2, '0');
    const dateKey = `${yyyy}-${mm}-${dd}`;

    const hh = String(clientDate.getUTCHours()).padStart(2, '0');
    const min = String(clientDate.getUTCMinutes()).padStart(2, '0');
    const currentHHMM = `${hh}:${min}`;
    const currentTotalMins = clientDate.getUTCHours() * 60 + clientDate.getUTCMinutes();
    const isDe = device.lang === 'de';

    for (let i = 0; i < device.blocks.length; i++) {
      const block = device.blocks[i];
      if (!block || block.alarmMuted) continue;
      const nextBlock = device.blocks[i + 1];

      if (device.alarms.startAlarmsEnabled && block.start === currentHHMM) {
        const dedupeKey = `${endpoint}|${dateKey}|${block.id}|start|${block.start}`;
        if (!firedPushKeys.has(dedupeKey)) {
          firedPushKeys.add(dedupeKey);
          void sendWebPushNotification(device.subscription, {
            title: `${isDe ? '⏰ Start' : '⏰ Start'}: ${block.title}`,
            body: isDe
              ? `Dein Lernblock beginnt jetzt (${block.start} – ${block.end}).`
              : `Your scheduled block begins now (${block.start} – ${block.end}).`,
            tag: `takt-start-${block.id}-${dateKey}`,
            kind: 'start',
            blockId: block.id,
            blockTitle: block.title,
            scheduledTime: block.start,
          });
        }
      }

      if (device.alarms.endAlarmsEnabled && block.end === currentHHMM) {
        const dedupeKey = `${endpoint}|${dateKey}|${block.id}|end|${block.end}`;
        if (!firedPushKeys.has(dedupeKey)) {
          firedPushKeys.add(dedupeKey);
          const body = nextBlock
            ? isDe
              ? `Aufgabe beendet (${block.end}). Als Nächstes: ${nextBlock.title} (${nextBlock.start}).`
              : `Task finished (${block.end}). Up next: ${nextBlock.title} (${nextBlock.start}).`
            : isDe
              ? `Aufgabe beendet (${block.end}). Letzter geplanter Block für heute!`
              : `Task finished (${block.end}). Final scheduled block of the day!`;
          void sendWebPushNotification(device.subscription, {
            title: `${isDe ? '✅ Beendet' : '✅ Finished'}: ${block.title}`,
            body,
            tag: `takt-end-${block.id}-${dateKey}`,
            kind: 'end',
            blockId: block.id,
            blockTitle: block.title,
            scheduledTime: block.end,
          });
        }
      }

      if (device.alarms.preWarningMinutes === 5) {
        const endMins = timeToMins(block.end);
        if (endMins - 5 === currentTotalMins) {
          const dedupeKey = `${endpoint}|${dateKey}|${block.id}|pre5|${block.end}`;
          if (!firedPushKeys.has(dedupeKey)) {
            firedPushKeys.add(dedupeKey);
            void sendWebPushNotification(device.subscription, {
              title: `${isDe ? '⏳ Noch 5 Min.' : '⏳ 5 min left'}: ${block.title}`,
              body: isDe
                ? `Schließe deine Notizen ab — endet um ${block.end}.`
                : `Wrap up your notes — finishes at ${block.end}.`,
              tag: `takt-pre-${block.id}-${dateKey}`,
              kind: 'prewarning',
              blockId: block.id,
              blockTitle: block.title,
              scheduledTime: currentHHMM,
            });
          }
        }
      }
    }
  });
}, 10000);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '1mb' }));

  app.get('/api/push/vapid-public-key', (_req, res) => {
    res.json({ publicKey: vapidKeys.publicKey });
  });

  app.post('/api/push/sync', (req, res) => {
    const { subscription, timezoneOffsetMinutes, lang, alarms, blocks } = req.body as Partial<StoredDeviceSchedule>;
    if (!subscription || !subscription.endpoint) {
      res.status(400).json({ error: 'Invalid PushSubscription' });
      return;
    }

    deviceRegistry.set(subscription.endpoint, {
      subscription,
      timezoneOffsetMinutes:
        typeof timezoneOffsetMinutes === 'number' ? timezoneOffsetMinutes : 0,
      lang: lang === 'de' ? 'de' : 'en',
      alarms: alarms || {
        masterEnabled: true,
        startAlarmsEnabled: true,
        endAlarmsEnabled: true,
        preWarningMinutes: 5,
      },
      blocks: Array.isArray(blocks) ? blocks : [],
      updatedAt: Date.now(),
    });
    savePersistedSchedules();

    res.json({
      ok: true,
      syncedBlocks: Array.isArray(blocks) ? blocks.filter((b) => !b.alarmMuted).length : 0,
    });
  });

  app.post('/api/push/test-delayed', (req, res) => {
    const { subscription, delaySeconds = 10, lang = 'en', blockTitle = 'German Vocabulary' } =
      req.body as {
        subscription?: PushSubscription;
        delaySeconds?: number;
        lang?: 'en' | 'de';
        blockTitle?: string;
      };

    if (!subscription || !subscription.endpoint) {
      res.status(400).json({ error: 'Missing push subscription' });
      return;
    }

    const clampedMs = Math.max(1000, Math.min(60000, Number(delaySeconds) * 1000));
    const isDe = lang === 'de';

    setTimeout(() => {
      void sendWebPushNotification(subscription, {
        title: isDe
          ? `🔔 Sperrbildschirm-Test: ${blockTitle}`
          : `🔔 Lock-Screen Test: ${blockTitle}`,
        body: isDe
          ? 'Takt Hintergrund-Push funktioniert! Deine Start- und End-Wecker klingeln pünktlich.'
          : 'Takt Background Push works! Your task start and finish alarms will wake your phone.',
        tag: `takt-lock-test-${Date.now()}`,
        kind: 'test',
        blockTitle,
      });
    }, clampedMs);

    res.json({ ok: true, scheduledInSeconds: Math.round(clampedMs / 1000) });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, watch: null },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Takt server with Web Push scheduler listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
