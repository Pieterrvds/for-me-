import 'server-only';
import {getExtras} from './extras';
import {addDays, dayKey} from './format';
import {getAgenda} from './google';
import {getHealth} from './health';
import {getMarket} from './market';
import {getNews} from './news';
import {dueMessages} from './notify-rules';
import {getDevices, getPrefs, pushBlocker, sendToDevices} from './push';
import {storeGet, storeSet} from './store';
import {getTasks} from './tasks';
import type {PushMessage} from './types';

// One check: gather what the pages show, ask the rules what is worth
// saying right now, drop what is switched off or already said, send the
// rest, and remember it. The scheduler calls this every quarter of an hour.

const SENT_KEY = 'push:sent';
/** The sent log only has to outlive the longest window a rule looks back. */
const SENT_KEEP_MS = 4 * 86_400_000;

type SentLog = Record<string, string>;

export interface NotifyRun {
  status: 'ok' | 'locked' | 'nostore' | 'nokeys' | 'nodevices';
  /** Messages the rules called for, after preferences and the sent log. */
  due: PushMessage[];
  delivered: number;
  failed: number;
}

export async function runNotifications(options: {
  now?: Date;
  /** Work out what would be sent, and send nothing. */
  isDryRun?: boolean;
} = {}): Promise<NotifyRun> {
  const empty = {due: [], delivered: 0, failed: 0};
  const blocker = pushBlocker();
  // A dry run is still useful before the keys exist.
  if (blocker && !(options.isDryRun && blocker === 'nokeys')) {
    return {status: blocker, ...empty};
  }
  const devices = await getDevices();
  if (devices.length === 0 && !options.isDryRun) return {status: 'nodevices', ...empty};

  const now = (options.now ?? new Date()).toISOString();
  const today = dayKey(now);
  const [agenda, tasks, health, news, market, extras, prefs, log] = await Promise.all([
    getAgenda(),
    getTasks(),
    getHealth([0, 1, 2, 3].map(back => addDays(today, -back))),
    getNews(),
    getMarket(),
    getExtras(),
    getPrefs(),
    storeGet<SentLog>(SENT_KEY),
  ]);
  const sent: SentLog = log ?? {};

  const due = dueMessages({
    now,
    agenda,
    tasks,
    health,
    news,
    market,
    weather: extras.weather,
    sentIds: Object.keys(sent),
  }).filter(message => message.kind !== 'test' && prefs[message.kind] && !sent[message.id]);
  if (options.isDryRun || due.length === 0) {
    return {status: 'ok', due, delivered: 0, failed: 0};
  }

  let delivered = 0;
  let failed = 0;
  for (const message of due) {
    const result = await sendToDevices(message, devices);
    delivered += result.delivered;
    failed += result.failed;
    // Kept as sent once any device has it; otherwise the next check retries.
    if (result.delivered > 0) sent[message.id] = now;
  }
  const cutoff = new Date(new Date(now).getTime() - SENT_KEEP_MS).toISOString();
  await storeSet(
    SENT_KEY,
    Object.fromEntries(Object.entries(sent).filter(([, at]) => at >= cutoff)),
  );
  return {status: 'ok', due, delivered, failed};
}
