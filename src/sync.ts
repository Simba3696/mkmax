// Cross-device sync through a secret GitHub Gist. Each device keeps its own token and the gist id
// in localStorage (never in the synced data); the gist holds one JSON file with the app state.
import type { AppState } from './types';
import { defaultState } from './defaults';

const CONFIG_KEY = 'mkmax:sync';
const API = 'https://api.github.com';
const FILE = 'mkmax-data.json';
const DESCRIPTION = 'MK Max sync data';

export interface SyncConfig {
  token: string;
  gistId: string;
  /** updatedAt of the data this device last pushed or pulled; tells us whether the other side moved on. */
  baseUpdatedAt: number;
}

export function loadSyncConfig(): SyncConfig | null {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    return raw ? (JSON.parse(raw) as SyncConfig) : null;
  } catch {
    return null;
  }
}

export function saveSyncConfig(cfg: SyncConfig | null) {
  try {
    if (cfg) localStorage.setItem(CONFIG_KEY, JSON.stringify(cfg));
    else localStorage.removeItem(CONFIG_KEY);
  } catch {
    /* storage blocked: sync just won't persist across reloads */
  }
}

/** A request that hangs rather than fails gives up after this, so a sync, and a pull waiting on it, always ends. */
const REQUEST_TIMEOUT_MS = 30 * 1000;

/** Runs a request, reading its answer included, with a signal that gives up after REQUEST_TIMEOUT_MS. */
async function inTime<T>(request: (signal: AbortSignal) => Promise<T>): Promise<T> {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(new Error(`GitHub didn’t answer within ${REQUEST_TIMEOUT_MS / 1000} seconds. Check your connection.`)), REQUEST_TIMEOUT_MS);
  try {
    return await request(abort.signal);
  } finally {
    clearTimeout(timer);
  }
}

function gh<T>(token: string, path: string, init?: RequestInit): Promise<T> {
  return inTime(async (signal) => {
    const res = await fetch(API + path, {
      ...init,
      signal,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (res.status === 401) throw new Error('GitHub rejected the token. Check it has the gist scope and hasn’t expired.');
    if (!res.ok) throw new Error(`GitHub error ${res.status}: ${(await res.text()).slice(0, 200)}`);
    return (await res.json()) as T;
  });
}

interface Gist {
  id: string;
  description: string | null;
  files: Record<string, { content?: string; truncated?: boolean; raw_url: string } | undefined>;
}

/**
 * Reuse this account's MK Max gist if one exists, otherwise create a secret one seeded with `state`; with no `state`,
 * null rather than create one.
 */
export async function findOrCreateGist(token: string, state: AppState | null): Promise<{ gistId: string; created: boolean } | null> {
  for (let page = 1; page <= 10; page++) {
    const gists = await gh<Gist[]>(token, `/gists?per_page=100&page=${page}`);
    const hit = gists.find((g) => g.description === DESCRIPTION && g.files[FILE]);
    if (hit) return { gistId: hit.id, created: false };
    if (gists.length < 100) break;
  }
  if (!state) return null;
  const created = await gh<Gist>(token, '/gists', {
    method: 'POST',
    body: JSON.stringify({ description: DESCRIPTION, public: false, files: { [FILE]: { content: JSON.stringify(state) } } }),
  });
  return { gistId: created.id, created: true };
}

/** The synced state, or null if the gist has no data file yet. */
export async function readRemote(cfg: SyncConfig): Promise<AppState | null> {
  const gist = await gh<Gist>(cfg.token, `/gists/${cfg.gistId}`);
  const file = gist.files[FILE];
  if (!file) return null;
  // A big file comes by a second request. An error page from it isn't the data: read as a copy with no version, it would
  // look like an outdated build's and be written over.
  const raw = async (signal: AbortSignal) => {
    const res = await fetch(file.raw_url, { signal });
    if (!res.ok) throw new Error(`GitHub error ${res.status} downloading the synced data`);
    return res.text();
  };
  const text = file.truncated || file.content == null ? await inTime(raw) : file.content;
  return JSON.parse(text) as AppState;
}

export async function writeRemote(cfg: SyncConfig, state: AppState) {
  await gh(cfg.token, `/gists/${cfg.gistId}`, { method: 'PATCH', body: JSON.stringify({ files: { [FILE]: { content: JSON.stringify(state) } } }) });
}

export const stamp = (s: AppState | null | undefined) => s?.updatedAt ?? 0;

/** JSON with object keys sorted, so two copies compare equal however their keys were ordered. */
const canonical = (v: unknown) =>
  JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : x));

/** Whether two copies hold the same data, ignoring when each was stamped. */
export const sameData = (a: AppState, b: AppState) => canonical({ ...a, updatedAt: 0 }) === canonical({ ...b, updatedAt: 0 });

/**
 * Builds up to 9d1ef68 (2026-09-28) wrote version 2 and treated any other version as the old F1-based format,
 * so a copy of one still open on another device raised every level by one when it pulled newer data, then
 * synced that back as version 2. Data saved as version 2 or lower is from one of those builds and never pulled; nor
 * is this device's own copy ever pushed after it loaded such a save (savedByOutdatedApp in storage.ts).
 */
export const fromOutdatedApp = (s: AppState) => ((s.version as number | undefined) ?? 1) <= 2;

export const OUTDATED_MESSAGE =
  'Another device synced data from an old version of MK Max, which raises every level by one. This device’s copy was kept and uploaded over it. Close MK Max on your other devices and open it again to update them.';

/**
 * Shown while this device's own save came from an outdated build (see savedByOutdatedApp in storage.ts) and the gist's
 * copy did too, so neither holds the user's real levels.
 */
export const OUTDATED_SAVE_MESSAGE =
  'This device’s data was saved by an old version of MK Max, which raises every level by one, and so was the copy in your gist. This device won’t upload it. Open MK Max on a device that was already up to date: it uploads its copy, and this device then downloads it.';

/**
 * Shown while this device's own save came from an outdated build and there's no synced copy to download in its place
 * (the gist has no data file, or there's no MK Max gist to connect to). The old build only raised levels by pulling
 * another device's data, so the right copy is on that device or in a backup.
 */
export const OUTDATED_SAVE_ALONE_MESSAGE =
  'This device’s data was saved by an old version of MK Max, which raises every level by one, and there’s no synced copy to download in its place. This device won’t upload it. Turn on sync on a device that was already up to date, and this device then downloads its copy, or restore a backup with Import backup in Settings → Data.';

const VERSION = defaultState().version;

/**
 * Data saved by a newer build than this one. This build would save it back in its own older format, dropping what it
 * doesn't know and making the newer build run its one-time upgrades again over settings the user changed since.
 */
export const fromNewerApp = (s: AppState) => ((s.version as number | undefined) ?? 1) > VERSION;

export const NEWER_MESSAGE =
  'Another device synced data from a newer version of MK Max, so this device won’t sync until it’s updated. Tap Reload when MK Max says a new version is ready, or close MK Max and open it again.';

/** Shown while this device's own save is from a newer version (see savedByNewerApp in storage.ts). */
export const NEWER_SAVE_MESSAGE =
  'The data saved in this browser is from a newer version of MK Max. This version only shows it: changes aren’t saved and sync is paused until MK Max updates. Tap Reload when MK Max says a new version is ready, or close MK Max and open it again.';

export const UNREADABLE_MESSAGE =
  'This version of MK Max can’t read the data in your gist, so this device won’t sync until it’s updated. The gist’s copy is left as it is. Tap Reload when MK Max says a new version is ready, or close MK Max and open it again.';

/**
 * What a sync should do, given the gist's copy, this device's copy, and the version both last agreed on.
 * Only one side changed → that side wins; both changed → the user decides. Data from an outdated app is
 * replaced with this device's copy; data from a newer app is left alone, and so is this device's copy. Two copies that differ only in their stamp aren't a conflict: both devices
 * made the same change by themselves (like moving the Realm Klash season end from the schedule).
 *
 * `outdatedSave`: this device's own copy was loaded from an outdated build's save, so it's never kept over the gist's.
 * The gist's copy is pulled whatever the stamps say, and if that one is outdated too, nothing moves ('bothOutdated')
 * until an up-to-date device overwrites it. Without this, the device itself, once updated, read the outdated copy in the
 * gist (its own upload) as 'outdated' and pushed its own copy, the same data, over it as current (2026-12-26). With no
 * gist file it isn't uploaded either ('outdatedAlone'): another device that finds the gist empty would push its own, but
 * one that finds the raised levels there, newer than what it last agreed, would pull them.
 */
export function decideSync(
  remote: AppState | null,
  local: AppState,
  base: number,
  outdatedSave = false,
): 'pull' | 'push' | 'conflict' | 'none' | 'outdated' | 'newer' | 'bothOutdated' | 'outdatedAlone' {
  // No gist file: this device's copy is the only one left.
  if (!remote) return outdatedSave ? 'outdatedAlone' : 'push';
  if (fromOutdatedApp(remote)) return outdatedSave ? 'bothOutdated' : 'outdated';
  if (fromNewerApp(remote)) return 'newer';
  if (outdatedSave) return 'pull';
  const remoteMoved = stamp(remote) > base;
  const localMoved = stamp(local) > base;
  if (remoteMoved && localMoved) return stamp(remote) === stamp(local) || sameData(remote, local) ? 'none' : 'conflict';
  if (remoteMoved) return 'pull';
  if (localMoved) return 'push';
  return 'none';
}
