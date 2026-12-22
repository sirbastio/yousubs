import { type Channel, type Group, type Library } from "./library";

export interface SyncArea {
  get(): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface Store {
  load(): Promise<Library>;
  update(change: (library: Library) => Library): Promise<Library>;
}

type Exclusive = <T>(task: () => Promise<T>) => Promise<T>;

const GROUPS_KEY = "groups";
const BUCKET_COUNT = 64;
const bucketKeys = Array.from({ length: BUCKET_COUNT }, (_, index) => `c${index}`);

function bucketOf(channelId: string): string {
  let hash = 0;
  for (const character of channelId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return `c${hash % BUCKET_COUNT}`;
}

const isStringPair = (value: unknown): value is [string, string] =>
  Array.isArray(value) && typeof value[0] === "string" && typeof value[1] === "string";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function decode(items: Record<string, unknown>): Library {
  const savedGroups = Array.isArray(items[GROUPS_KEY]) ? items[GROUPS_KEY] : [];
  const groups: Group[] = savedGroups.filter(isStringPair).map(([id, name]) => ({ id, name }));
  const known = new Set(groups.map((group) => group.id));
  const channels: Record<string, Channel> = {};
  for (const key of bucketKeys) {
    const bucket = items[key];
    if (!isRecord(bucket)) continue;
    for (const [id, saved] of Object.entries(bucket)) {
      if (!Array.isArray(saved) || typeof saved[0] !== "string") continue;
      const [name, subscribed, ...groupIds] = saved;
      channels[id] = { id, name, subscribed: subscribed === 1, groupIds: groupIds.filter((id) => known.has(id)) };
    }
  }
  return { groups, channels };
}

function encode(library: Library): Record<string, unknown> {
  const buckets: Record<string, Record<string, unknown>> = Object.fromEntries(bucketKeys.map((key) => [key, {}]));
  for (const { id, name, subscribed, groupIds } of Object.values(library.channels)) {
    buckets[bucketOf(id)]![id] = [name, subscribed ? 1 : 0, ...groupIds];
  }
  return { [GROUPS_KEY]: library.groups.map((group) => [group.id, group.name]), ...buckets };
}

function explain(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  if (/MAX_WRITE_OPERATIONS/.test(message)) {
    return new Error("Too many changes at once. Wait a minute, then try again.", { cause: error });
  }
  if (/QUOTA_BYTES|MAX_ITEMS/.test(message)) {
    return new Error("YouSubs storage is full, so that change wasn't saved. Remove some channels first.", {
      cause: error,
    });
  }
  if (/context invalidated/i.test(message)) {
    return new Error("YouSubs was updated. Reload this page to keep using it.", { cause: error });
  }
  return new Error("Couldn't save that change. Try again.", { cause: error });
}

export function oneAtATime(): Exclusive {
  let last: Promise<unknown> = Promise.resolve();
  return (task) => {
    const run = last.then(task, task);
    last = run.catch(() => undefined);
    return run;
  };
}

export function createStore(area: SyncArea, exclusive: Exclusive = oneAtATime()): Store {
  const load = async () => decode(await area.get());
  return {
    load,
    update: (change) =>
      exclusive(async () => {
        try {
          const saved = await area.get();
          const next = change(decode(saved));
          const changed = Object.entries(encode(next)).filter(
            ([key, value]) => JSON.stringify(value) !== JSON.stringify(saved[key] ?? (key === GROUPS_KEY ? [] : {})),
          );
          if (changed.length > 0) await area.set(Object.fromEntries(changed));
          return next;
        } catch (error) {
          throw explain(error);
        }
      }),
  };
}
