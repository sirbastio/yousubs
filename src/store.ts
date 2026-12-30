import { type Channel, type Group, type Library } from "./library";

export interface Area {
  get(): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
}

export interface Store {
  load(): Promise<Library>;
  update(change: (library: Library) => Library): Promise<Library>;
}

const LOCK = "yousubs-library";
const GROUPS_KEY = "groups";
export const UNGROUPED_KEY = "ungrouped";
const BUCKET_COUNT = 64;
const bucketKeys = Array.from({ length: BUCKET_COUNT }, (_, index) => `c${index}`);

function bucketOf(channelId: string): string {
  let hash = 0;
  for (const character of channelId) hash = (hash * 31 + character.charCodeAt(0)) >>> 0;
  return `c${hash % BUCKET_COUNT}`;
}

const isSavedGroup = (value: unknown): value is [string, string, unknown?] =>
  Array.isArray(value) && typeof value[0] === "string" && typeof value[1] === "string";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function readChannels(saved: unknown): Record<string, Channel> {
  if (!isRecord(saved)) return {};
  const channels: Record<string, Channel> = {};
  for (const [id, entry] of Object.entries(saved)) {
    if (!Array.isArray(entry) || typeof entry[0] !== "string" || !entry[0]) continue;
    const [name, accounts, ...groupIds] = entry;
    const subscribedBy = typeof accounts === "string" && accounts ? accounts.split(",") : [];
    channels[id] = { id, name, subscribedBy, groupIds };
  }
  return channels;
}

function decode(items: Record<string, unknown>, ungrouped: unknown): Library {
  const savedGroups = Array.isArray(items[GROUPS_KEY]) ? items[GROUPS_KEY] : [];
  const groups: Group[] = savedGroups
    .filter(isSavedGroup)
    .map(([id, name, icon]) => (typeof icon === "string" && icon ? { id, name, icon } : { id, name }));
  // Another computer may have grouped a channel that is still ungrouped here, so what is synced wins.
  const channels = Object.assign(readChannels(ungrouped), ...bucketKeys.map((key) => readChannels(items[key])));
  return { groups, channels };
}

function encode(library: Library): { synced: Record<string, unknown>; ungrouped: Record<string, unknown> } {
  const buckets: Record<string, Record<string, unknown>> = Object.fromEntries(bucketKeys.map((key) => [key, {}]));
  const ungrouped: Record<string, unknown> = {};
  for (const { id, name, subscribedBy, groupIds } of Object.values(library.channels)) {
    const place = groupIds.length > 0 ? buckets[bucketOf(id)]! : ungrouped;
    place[id] = [name, subscribedBy.join(","), ...groupIds];
  }
  const groups = library.groups.map(({ id, name, icon }) => (icon ? [id, name, icon] : [id, name]));
  return { synced: { [GROUPS_KEY]: groups, ...buckets }, ungrouped };
}

function explain(error: unknown): Error {
  const message = error instanceof Error ? error.message : String(error);
  if (/max_?write_?operations/i.test(message)) {
    return new Error("Too many changes at once. Wait a minute, then try again.", { cause: error });
  }
  if (/quota/i.test(message)) {
    return new Error("YouSubs storage is full, so that change wasn't saved. Delete some groups first.", {
      cause: error,
    });
  }
  if (/context invalidated/i.test(message)) {
    return new Error("YouSubs was updated. Reload this page to keep using it.", { cause: error });
  }
  return new Error("Couldn't save that change. Try again.", { cause: error });
}

const isSame = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

// Sync storage is small, so it only holds what other computers can't find out: groups and the channels in them. Each
// computer reads the other subscriptions from YouTube.
export function createStore(sync: Area, local: Area): Store {
  const load = async () => decode(await sync.get(), (await local.get())[UNGROUPED_KEY]);
  return {
    load,
    update: (change) =>
      navigator.locks.request(LOCK, async () => {
        try {
          const saved = await sync.get();
          const savedHere = (await local.get())[UNGROUPED_KEY] ?? {};
          const next = change(decode(saved, savedHere));
          const { synced, ungrouped } = encode(next);
          const changed = Object.entries(synced).filter(
            ([key, value]) => !isSame(value, saved[key] ?? (key === GROUPS_KEY ? [] : {})),
          );
          // Synced first: if there is no room there, nothing changes here either.
          if (changed.length > 0) await sync.set(Object.fromEntries(changed));
          if (!isSame(ungrouped, savedHere)) await local.set({ [UNGROUPED_KEY]: ungrouped });
          return next;
        } catch (error) {
          throw explain(error);
        }
      }),
  };
}
