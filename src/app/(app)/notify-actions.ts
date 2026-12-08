'use server';

import {revalidatePath} from 'next/cache';
import {
  addDevice,
  getDevices,
  pushBlocker,
  removeDevice,
  savePrefs,
  sendToDevices,
} from '@/lib/push';
import type {NotifyPrefs} from '@/lib/types';

// Server actions behind the Notifications block in Settings.

type Result<T = undefined> = {ok: true; value: T} | {ok: false; message: string};

const BLOCKED = {
  locked: 'Set APP_PASSWORD before this deployment may send notifications',
  nostore: 'Notifications need a data store to remember your devices',
  nokeys: 'Notifications need the VAPID keys. Run npm run push:keys',
} as const;

function blocked(): string | null {
  const blocker = pushBlocker();
  return blocker ? BLOCKED[blocker] : null;
}

/**
 * The push services browsers use: Chrome and most Android browsers, Safari,
 * Firefox, Edge. The server only ever posts to one of these.
 */
const PUSH_HOSTS = [
  'fcm.googleapis.com',
  '.push.apple.com',
  '.push.services.mozilla.com',
  '.notify.windows.com',
];

function isPushService(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === 'https:' &&
      PUSH_HOSTS.some(host =>
        host.startsWith('.') ? url.hostname.endsWith(host) : url.hostname === host,
      )
    );
  } catch {
    return false;
  }
}

/** "iPhone, Safari": told from the browser's own description of itself. */
function deviceLabel(userAgent: string): string {
  const device = /iPhone/.test(userAgent)
    ? 'iPhone'
    : /iPad/.test(userAgent)
      ? 'iPad'
      : /Android/.test(userAgent)
        ? 'Android'
        : /Macintosh/.test(userAgent)
          ? 'Mac'
          : /Windows/.test(userAgent)
            ? 'Windows'
            : /Linux/.test(userAgent)
              ? 'Linux'
              : 'Device';
  const browser = /Edg\//.test(userAgent)
    ? 'Edge'
    : /Firefox\//.test(userAgent)
      ? 'Firefox'
      : /Chrome\//.test(userAgent)
        ? 'Chrome'
        : /Safari\//.test(userAgent)
          ? 'Safari'
          : 'browser';
  return `${device}, ${browser}`;
}

export async function subscribeAction(
  subscription: {endpoint?: string; keys?: {p256dh?: string; auth?: string}},
  userAgent: string,
): Promise<Result> {
  const problem = blocked();
  if (problem) return {ok: false, message: problem};
  const {endpoint, keys} = subscription;
  if (!endpoint || !keys?.p256dh || !keys.auth) {
    return {ok: false, message: 'The browser did not hand over a usable address'};
  }
  if (!isPushService(endpoint)) {
    return {ok: false, message: "This browser's push service is not one Daybook knows"};
  }
  await addDevice({
    endpoint,
    keys: {p256dh: keys.p256dh, auth: keys.auth},
    label: deviceLabel(userAgent.slice(0, 400)),
    addedAt: new Date().toISOString(),
  });
  revalidatePath('/settings');
  return {ok: true, value: undefined};
}

export async function unsubscribeAction(endpoint: string): Promise<Result> {
  const problem = blocked();
  if (problem) return {ok: false, message: problem};
  await removeDevice(endpoint);
  revalidatePath('/settings');
  return {ok: true, value: undefined};
}

export async function savePrefsAction(prefs: NotifyPrefs): Promise<Result<NotifyPrefs>> {
  const problem = blocked();
  if (problem) return {ok: false, message: problem};
  const saved = await savePrefs(prefs);
  revalidatePath('/settings');
  return {ok: true, value: saved};
}

export async function sendTestAction(): Promise<Result<string>> {
  const problem = blocked();
  if (problem) return {ok: false, message: problem};
  const devices = await getDevices();
  if (devices.length === 0) {
    return {ok: false, message: 'No device has notifications turned on yet'};
  }
  const result = await sendToDevices(
    {
      id: `test:${Date.now()}`,
      kind: 'test',
      title: 'Daybook can reach this device',
      body: 'Reminders, meal check-ins and headlines arrive like this',
      url: '/settings',
    },
    devices,
  );
  if (result.delivered === 0) {
    return {
      ok: false,
      message:
        result.expired > 0
          ? 'That device no longer accepts messages. Turn notifications on again'
          : 'The push service did not accept the message. Check the VAPID keys',
    };
  }
  return {
    ok: true,
    value: `Sent to ${result.delivered} device${result.delivered === 1 ? '' : 's'}`,
  };
}
