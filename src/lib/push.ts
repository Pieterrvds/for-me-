import 'server-only';
import {sendNotification} from 'web-push';
import {personalDataAllowed} from './auth';
import {storeGet, storeKind, storeSet, storeUpdate} from './store';
import type {NotifyPrefs, PushDevice, PushMessage} from './types';

// Web Push: the browser on each device hands over an address at its push
// service (Apple, Google, Mozilla); a message signed with this app's VAPID
// key and sent there appears as a notification, with the app closed.
// `npm run push:keys` makes the key pair.

// Read on the server and handed to the page; the older public-prefixed name
// still works.
const PUBLIC_KEY = process.env.VAPID_PUBLIC_KEY ?? process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const PRIVATE_KEY = process.env.VAPID_PRIVATE_KEY;
/** Push services want a way to reach whoever runs the sender. */
const SUBJECT = process.env.VAPID_SUBJECT ?? 'mailto:daybook@example.com';
const DEVICES_KEY = 'push:devices';
const PREFS_KEY = 'push:prefs';
/** How long a push service may hold a message for a phone that is off. */
const TTL_SECONDS = 2 * 60 * 60;

export const DEFAULT_PREFS: NotifyPrefs = {
  agenda: true,
  tasks: true,
  training: true,
  meals: true,
  news: true,
  markets: true,
};

export function isPushConfigured(): boolean {
  return Boolean(PUBLIC_KEY && PRIVATE_KEY);
}

export function pushPublicKey(): string | null {
  return isPushConfigured() ? PUBLIC_KEY! : null;
}

/** Why notifications cannot be set up here, or null when they can. */
export function pushBlocker(): 'locked' | 'nostore' | 'nokeys' | null {
  if (!personalDataAllowed()) return 'locked';
  if (!storeKind()) return 'nostore';
  return isPushConfigured() ? null : 'nokeys';
}

export async function getDevices(): Promise<PushDevice[]> {
  if (!storeKind()) return [];
  return (await storeGet<PushDevice[]>(DEVICES_KEY)) ?? [];
}

export async function addDevice(device: PushDevice): Promise<void> {
  await storeUpdate<PushDevice[]>(DEVICES_KEY, [], devices => [
    ...devices.filter(entry => entry.endpoint !== device.endpoint),
    device,
  ]);
}

export async function removeDevice(endpoint: string): Promise<void> {
  await storeUpdate<PushDevice[]>(DEVICES_KEY, [], devices =>
    devices.filter(entry => entry.endpoint !== endpoint),
  );
}

export async function getPrefs(): Promise<NotifyPrefs> {
  if (!storeKind()) return DEFAULT_PREFS;
  return {...DEFAULT_PREFS, ...((await storeGet<Partial<NotifyPrefs>>(PREFS_KEY)) ?? {})};
}

export async function savePrefs(prefs: NotifyPrefs): Promise<NotifyPrefs> {
  const clean = Object.fromEntries(
    (Object.keys(DEFAULT_PREFS) as (keyof NotifyPrefs)[]).map(key => [key, Boolean(prefs[key])]),
  ) as unknown as NotifyPrefs;
  await storeSet(PREFS_KEY, clean);
  return clean;
}

export interface SendResult {
  delivered: number;
  /** Devices whose address the push service no longer knows; forgotten here too. */
  expired: number;
  failed: number;
}

/** Sends one message to every device. Never throws; counts what happened. */
export async function sendToDevices(
  message: PushMessage,
  devices: PushDevice[],
): Promise<SendResult> {
  const result: SendResult = {delivered: 0, expired: 0, failed: 0};
  if (!isPushConfigured() || devices.length === 0) return result;
  const vapidDetails = {subject: SUBJECT, publicKey: PUBLIC_KEY!, privateKey: PRIVATE_KEY!};
  const payload = JSON.stringify(message);
  await Promise.all(
    devices.map(async device => {
      try {
        await sendNotification({endpoint: device.endpoint, keys: device.keys}, payload, {
          vapidDetails,
          TTL: TTL_SECONDS,
          urgency: 'normal',
        });
        result.delivered += 1;
      } catch (error) {
        const status = (error as {statusCode?: number}).statusCode;
        if (status === 404 || status === 410) {
          result.expired += 1;
          await removeDevice(device.endpoint).catch(() => {});
        } else {
          result.failed += 1;
        }
      }
    }),
  );
  return result;
}
