'use client';

import {useEffect, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {List, ListItem} from '@astryxdesign/core/List';
import {HStack, VStack} from '@astryxdesign/core/Stack';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {
  savePrefsAction,
  sendTestAction,
  subscribeAction,
  unsubscribeAction,
} from '@/app/(app)/notify-actions';
import {dayKey, formatDayShort} from '@/lib/format';
import type {NotifyPrefs} from '@/lib/types';

export interface NotificationProps {
  /** Why notifications cannot be set up on this deployment, if they cannot. */
  blocker: 'locked' | 'nostore' | 'nokeys' | null;
  publicKey: string | null;
  prefs: NotifyPrefs;
  devices: {endpoint: string; label: string; addedAt: string}[];
  /** Whether CRON_SECRET is set, so a scheduler can ask what is due. */
  hasScheduler: boolean;
}

const KINDS: {key: keyof NotifyPrefs; label: string; description: string}[] = [
  {
    key: 'agenda',
    label: 'Agenda',
    description: 'A brief of the day in the morning, and a reminder shortly before each event',
  },
  {
    key: 'tasks',
    label: 'Tasks',
    description: 'Around six in the evening, when something due today is still open',
  },
  {
    key: 'training',
    label: 'Training',
    description: 'A reminder before each session, and when to eat ahead of a late one',
  },
  {
    key: 'meals',
    label: 'Meals',
    description:
      'Lunch not logged by half past one, and the day against its energy and protein target at half past eight',
  },
  {
    key: 'news',
    label: 'Watchlist news',
    description: 'A fresh headline about one of your tickers, three a day at most',
  },
  {
    key: 'markets',
    label: 'Market moves',
    description: 'When one of your tickers closes 3% or more up or down',
  },
];

const BLOCKED = {
  locked: 'This deployment has no password, so it sends nothing. Set APP_PASSWORD first',
  nostore: 'Notifications need a data store to remember your devices and what was already sent',
  nokeys:
    'Run npm run push:keys and set the lines it prints. They sign the messages so only this app can send them',
} as const;

type Support = 'checking' | 'ready' | 'install-first' | 'unsupported';

/** The server's public key, in the bytes the browser asks for. */
function keyBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(padded + '='.repeat((4 - (padded.length % 4)) % 4));
  const bytes = new Uint8Array(new ArrayBuffer(raw.length));
  for (let index = 0; index < raw.length; index++) bytes[index] = raw.charCodeAt(index);
  return bytes;
}

/**
 * Turns notifications on or off for the device in hand, picks what Daybook
 * may speak about, and sends a test. Each device is switched on by itself.
 */
export function NotificationSettings({
  blocker,
  publicKey,
  prefs: savedPrefs,
  devices,
  hasScheduler,
}: NotificationProps) {
  const [support, setSupport] = useState<Support>('checking');
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [prefs, setPrefs] = useState(savedPrefs);
  const [isBusy, setIsBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    (async () => {
      const hasPush =
        'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
      if (!hasPush) {
        // An iPhone offers push only to a site added to the Home Screen.
        const isApple = /iPhone|iPad|iPod/.test(navigator.userAgent);
        if (isCurrent) setSupport(isApple ? 'install-first' : 'unsupported');
        return;
      }
      const registration = await navigator.serviceWorker.getRegistration();
      const subscription = await registration?.pushManager.getSubscription();
      if (!isCurrent) return;
      setEndpoint(subscription?.endpoint ?? null);
      setSupport('ready');
    })().catch(() => isCurrent && setSupport('unsupported'));
    return () => {
      isCurrent = false;
    };
  }, []);

  if (blocker) {
    return <Text color="secondary">{BLOCKED[blocker]}</Text>;
  }

  const isOn = endpoint !== null && devices.some(device => device.endpoint === endpoint);

  const turnOn = async () => {
    if (!publicKey) return;
    setIsBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      await navigator.serviceWorker.ready;
      if ((await Notification.requestPermission()) !== 'granted') {
        setMessage(
          "Notifications are blocked for this site. Allow them in the browser's site settings, then try again",
        );
        return;
      }
      const options = {userVisibleOnly: true, applicationServerKey: keyBytes(publicKey)};
      const subscription = await registration.pushManager.subscribe(options).catch(async () => {
        // An address made with an earlier key pair has to go first.
        await (await registration.pushManager.getSubscription())?.unsubscribe();
        return registration.pushManager.subscribe(options);
      });
      const result = await subscribeAction(subscription.toJSON(), navigator.userAgent);
      if (result.ok) {
        setEndpoint(subscription.endpoint);
        setMessage('On for this device. Send a test to see it arrive');
      } else {
        setMessage(result.message);
      }
    } catch (error) {
      setMessage(`This device could not be set up: ${(error as Error).message}`);
    } finally {
      setIsBusy(false);
    }
  };

  const turnOff = async () => {
    setIsBusy(true);
    setMessage(null);
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      await (await registration?.pushManager.getSubscription())?.unsubscribe();
      if (endpoint) await unsubscribeAction(endpoint);
      setEndpoint(null);
      setMessage('Off for this device');
    } finally {
      setIsBusy(false);
    }
  };

  const sendTest = async () => {
    setIsBusy(true);
    const result = await sendTestAction();
    setMessage(result.ok ? result.value : result.message);
    setIsBusy(false);
  };

  const toggle = async (key: keyof NotifyPrefs, value: boolean) => {
    const next = {...prefs, [key]: value};
    setPrefs(next);
    const result = await savePrefsAction(next);
    if (!result.ok) {
      setPrefs(prefs);
      setMessage(result.message);
    }
  };

  return (
    <VStack gap={5}>
      <VStack gap={2}>
        <HStack gap={3} vAlign="center" wrap="wrap">
          {isOn ? (
            <Button
              label="Turn off on this device"
              variant="secondary"
              isLoading={isBusy}
              clickAction={turnOff}
            />
          ) : (
            <Button
              label="Turn on for this device"
              variant="primary"
              isLoading={isBusy}
              isDisabled={support !== 'ready'}
              clickAction={turnOn}
            />
          )}
          <Button
            label="Send a test"
            variant="secondary"
            isDisabled={isBusy || devices.length === 0}
            clickAction={sendTest}
          />
          {message ? <Text type="supporting">{message}</Text> : null}
        </HStack>
        {support === 'install-first' ? (
          <Text type="supporting" color="secondary">
            On an iPhone or iPad, add Daybook to the Home Screen first: the Share button, then
            Add to Home Screen. Open it from there and come back to this page
          </Text>
        ) : null}
        {support === 'unsupported' ? (
          <Text type="supporting" color="secondary">
            This browser cannot receive notifications
          </Text>
        ) : null}
        {hasScheduler ? null : (
          <Text type="supporting" color="secondary">
            Only the test arrives for now. Set CRON_SECRET and let a scheduler call
            /api/cron/notify every quarter of an hour; the README has the steps
          </Text>
        )}
      </VStack>

      <List hasDividers edge="flush">
        {KINDS.map(kind => (
          <ListItem
            key={kind.key}
            label={kind.label}
            description={
              <Text type="supporting" color="secondary">
                {kind.description}
              </Text>
            }
            endContent={
              <Switch
                label={kind.label}
                isLabelHidden
                value={prefs[kind.key]}
                changeAction={value => toggle(kind.key, value)}
              />
            }
          />
        ))}
      </List>

      {devices.length > 0 ? (
        <VStack gap={2}>
          <Text weight="medium">Devices</Text>
          <List hasDividers edge="flush">
            {devices.map(device => (
              <ListItem
                key={device.endpoint}
                label={device.label}
                description={`Since ${formatDayShort(dayKey(device.addedAt))}`}
                endContent={
                  device.endpoint === endpoint ? (
                    <Text type="supporting" color="secondary">
                      This device
                    </Text>
                  ) : undefined
                }
              />
            ))}
          </List>
        </VStack>
      ) : null}
    </VStack>
  );
}
