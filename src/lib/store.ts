import 'server-only';
import {mkdir, readFile, rename, writeFile} from 'node:fs/promises';
import path from 'node:path';

// Daybook keeps very little: a profile, the meals of each day, the devices
// that asked for notifications, and what was already sent. A key-value
// store is enough. Two back ends:
//
//   - Upstash Redis over its REST API, when its URL and token are set
//     (Vercel's KV integration provides the same pair under KV_* names).
//     This is what a deployment uses; a serverless host has no disk.
//   - A JSON file in data/private, otherwise. Git-ignored. Used on your own
//     machine, and on a self-hosted server with DAYBOOK_DATA_DIR set.

const REST_URL = process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL;
const REST_TOKEN =
  process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN;
const PREFIX = 'daybook:';

function fileDir(): string | null {
  if (process.env.DAYBOOK_DATA_DIR) return process.env.DAYBOOK_DATA_DIR;
  // A deployment's own disk is read-only or thrown away between requests.
  if (process.env.NODE_ENV === 'production') return null;
  return path.join(process.cwd(), 'data', 'private');
}

export function storeKind(): 'redis' | 'file' | null {
  if (REST_URL && REST_TOKEN) return 'redis';
  return fileDir() ? 'file' : null;
}

async function redis<T>(command: (string | number)[]): Promise<T> {
  const res = await fetch(REST_URL!, {
    method: 'POST',
    cache: 'no-store',
    signal: AbortSignal.timeout(6_000),
    headers: {
      authorization: `Bearer ${REST_TOKEN}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(command),
  });
  const body = (await res.json()) as {result?: T; error?: string};
  if (!res.ok || body.error) {
    throw new Error(`The data store answered ${res.status}: ${body.error ?? 'no detail'}`);
  }
  return body.result as T;
}

// The file back end serves one process; a queue keeps two saves in the
// same instant from overwriting each other.
let fileQueue: Promise<unknown> = Promise.resolve();

async function readAll(dir: string): Promise<Record<string, unknown>> {
  try {
    return JSON.parse(await readFile(path.join(dir, 'store.json'), 'utf8'));
  } catch {
    return {};
  }
}

export async function storeGet<T>(key: string): Promise<T | null> {
  const kind = storeKind();
  if (kind === 'redis') {
    const raw = await redis<string | null>(['GET', PREFIX + key]);
    return raw === null ? null : (JSON.parse(raw) as T);
  }
  if (kind === 'file') {
    await fileQueue.catch(() => {});
    return ((await readAll(fileDir()!))[key] as T | undefined) ?? null;
  }
  return null;
}

export async function storeSet(key: string, value: unknown): Promise<void> {
  const kind = storeKind();
  if (kind === 'redis') {
    await redis(['SET', PREFIX + key, JSON.stringify(value)]);
    return;
  }
  if (kind === 'file') {
    const dir = fileDir()!;
    const write = fileQueue
      .catch(() => {})
      .then(async () => {
        const all = await readAll(dir);
        all[key] = value;
        await mkdir(dir, {recursive: true});
        const target = path.join(dir, 'store.json');
        await writeFile(`${target}.tmp`, JSON.stringify(all, null, 2));
        await rename(`${target}.tmp`, target);
      });
    fileQueue = write;
    await write;
    return;
  }
  throw new Error('No data store is configured');
}

/** Read, change and save one value. Not atomic across servers; fine for one person. */
export async function storeUpdate<T>(
  key: string,
  fallback: T,
  change: (current: T) => T,
): Promise<T> {
  const next = change((await storeGet<T>(key)) ?? fallback);
  await storeSet(key, next);
  return next;
}
