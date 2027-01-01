import { useEffect, useState } from "preact/hooks";
import { type Latest, withSeen } from "./latest";
import type { Video } from "./feed";
import type { LastUpload } from "./inactive";
import { type ChannelRef, type Library, emptyLibrary } from "./library";
import { UNGROUPED_KEY, createStore } from "./store";
import { type Watched, neverRead } from "./watched";
import type { PageChannel } from "./youtube-data";

interface State {
  library: Library;
  avatars: Record<string, string>;
  lastUploads: Record<string, LastUpload>;
  message: Message | null;
  account: string | null;
  refreshes: Record<string, Refresh>;
  latest: Record<string, Latest>;
  groupsOpen: boolean;
  showShorts: boolean;
  showLive: boolean;
  watched: Record<string, Watched>;
}

export interface Message {
  text: string;
  undo?: () => void;
}

export interface Refresh {
  read: number;
  failed: boolean;
  gone: string[];
  partial: boolean;
  problem: string | null;
  // When a list longer than YouTube's page was last read to its end.
  readAll?: number;
  // The order YouTube's page had, while YouSubs has it in another.
  goBackTo?: number;
}

const AVATARS_KEY = "avatars";
const LAST_UPLOADS_KEY = "lastUploads";
const DESCRIPTIONS_KEY = "descriptions";
const FEEDS_KEY = "feeds";
const REFRESHES_KEY = "refreshes";
const LATEST_KEY = "latest";
const GROUPS_OPEN_KEY = "groupsOpen";
const SHOW_SHORTS_KEY = "showShorts";
const SHOW_LIVE_KEY = "showLive";
const WATCHED_KEY = "watched";
const MESSAGE_TIME = 8000;
const SAVE_LENGTHS_AFTER = 5000;
export const LONGEST_DESCRIPTION = 200;

const store = createStore(
  { get: () => chrome.storage.sync.get(null), set: (items) => chrome.storage.sync.set(items) },
  { get: () => chrome.storage.local.get(UNGROUPED_KEY), set: (items) => chrome.storage.local.set(items) },
);

let state: State = {
  library: emptyLibrary,
  avatars: {},
  lastUploads: {},
  message: null,
  account: null,
  refreshes: {},
  latest: {},
  groupsOpen: true,
  showShorts: true,
  showLive: false,
  watched: {},
};
const listeners = new Set<() => void>();
let messageTimer = 0;
let unlessUndone: (() => void) | undefined;

export function setState(change: Partial<State>): void {
  state = { ...state, ...change };
  for (const listener of listeners) listener();
}

export function onChange(listener: () => void): void {
  listeners.add(listener);
}

export function useYouSubs(): State {
  const [, refresh] = useState({});
  useEffect(() => {
    const listener = () => refresh({});
    listeners.add(listener);
    listener();
    return () => void listeners.delete(listener);
  }, []);
  return state;
}

// `otherwise` runs once the message goes away in any way but Undo.
export function showMessage(text: string | null, choice?: { undo: () => void; otherwise?: () => void }): void {
  clearTimeout(messageTimer);
  const before = unlessUndone;
  unlessUndone = choice?.otherwise;
  const undo = choice && (() => {
    unlessUndone = undefined;
    showMessage(null);
    choice.undo();
  });
  setState({ message: text === null ? null : { text, undo } });
  if (text !== null) messageTimer = window.setTimeout(() => showMessage(null), MESSAGE_TIME);
  before?.();
}

async function loadLocal<T>(key: string): Promise<Record<string, T>> {
  return ((await chrome.storage.local.get(key))[key] as Record<string, T> | undefined) ?? {};
}

const loadAvatars = () => loadLocal<string>(AVATARS_KEY);
const loadLastUploads = () => loadLocal<LastUpload>(LAST_UPLOADS_KEY);
export const loadRefreshes = () => loadLocal<Refresh>(REFRESHES_KEY);
export const loadLatest = () => loadLocal<Latest>(LATEST_KEY);
export const loadWatched = () => loadLocal<Watched>(WATCHED_KEY);

const isOn = async (key: string, atFirst = true): Promise<boolean> =>
  ((await chrome.storage.local.get(key))[key] ?? atFirst) === true;

export async function setGroupsOpen(groupsOpen: boolean): Promise<void> {
  setState({ groupsOpen });
  await chrome.storage.local.set({ [GROUPS_OPEN_KEY]: groupsOpen });
}

export async function setShowShorts(showShorts: boolean): Promise<void> {
  setState({ showShorts });
  await chrome.storage.local.set({ [SHOW_SHORTS_KEY]: showShorts });
}

export async function setShowLive(showLive: boolean): Promise<void> {
  setState({ showLive });
  await chrome.storage.local.set({ [SHOW_LIVE_KEY]: showLive });
}

export async function saveRefresh(account: string, refresh: Refresh): Promise<void> {
  const refreshes = { ...(await loadRefreshes()), [account]: refresh };
  await chrome.storage.local.set({ [REFRESHES_KEY]: refreshes });
  setState({ refreshes });
}

export const changeLatest = (account: string, change: (before: Latest | undefined) => Latest): Promise<void> =>
  navigator.locks.request("yousubs-latest", async () => {
    const saved = await loadLatest();
    const latest = { ...saved, [account]: change(saved[account]) };
    await chrome.storage.local.set({ [LATEST_KEY]: latest });
    setState({ latest });
  });

export async function markSeen(groupId: string, shown: { id: string }[] = []): Promise<void> {
  const { account, library, latest, showLive } = state;
  const known = account && latest[account];
  if (!known || document.visibilityState !== "visible" || !library.groups.some(({ id }) => id === groupId)) return;
  if (withSeen(known, groupId, shown, showLive) === known) return;
  await changeLatest(account, (before) => withSeen(before ?? known, groupId, shown, showLive)).catch(() => {});
}

export const changeWatched = (change: (watched: State["watched"]) => State["watched"]): Promise<void> =>
  navigator.locks.request("yousubs-watched", async () => {
    const watched = change(await loadWatched());
    await chrome.storage.local.set({ [WATCHED_KEY]: watched });
    setState({ watched });
  });

export const setHideWatched = (account: string, hide: boolean): Promise<void> =>
  changeWatched((watched) => ({ ...watched, [account]: hide ? neverRead : { ...neverRead, off: true } }));

export async function start(): Promise<void> {
  const refresh = async () => setState({ library: await store.load() });
  const refreshLocal = async () =>
    setState({
      avatars: await loadAvatars(),
      lastUploads: await loadLastUploads(),
      refreshes: await loadRefreshes(),
      latest: await loadLatest(),
      groupsOpen: await isOn(GROUPS_OPEN_KEY),
      showShorts: await isOn(SHOW_SHORTS_KEY),
      showLive: await isOn(SHOW_LIVE_KEY, false),
      watched: await loadWatched(),
    });
  chrome.storage.onChanged.addListener(async (changes, area) => {
    if (area === "sync" || UNGROUPED_KEY in changes) await refresh();
    if (area === "local") await refreshLocal();
  });
  await refreshLocal();
  await refresh();
}

const isShown = (channelId: string): boolean => channelId in state.library.channels;

export async function saveLibrary(change: (library: Library) => Library): Promise<{ problem: string | null }> {
  try {
    setState({ library: await store.update(change) });
  } catch (error) {
    return { problem: (error as Error).message };
  }
  // The change itself is saved by now, so it still counts when this fails, as it can when storage here is full.
  await forgetRemoved().catch(() => {});
  return { problem: null };
}

async function forgetRemoved(): Promise<void> {
  if (Object.keys(state.avatars).some((id) => !isShown(id))) await changeAvatars({});
  if (Object.keys(state.lastUploads).some((id) => !isShown(id))) await rememberLastUploads({});
  await rememberDescriptions([]);
}

export async function changeLibrary(change: (library: Library) => Library): Promise<boolean> {
  const { problem } = await saveLibrary(change);
  if (problem) showMessage(problem);
  return !problem;
}

const changeAvatars = (found: Record<string, string>): Promise<void> =>
  navigator.locks.request("yousubs-avatars", async () => {
    const all = Object.entries({ ...(await loadAvatars()), ...found });
    const avatars = Object.fromEntries(all.filter(([id]) => isShown(id)));
    setState({ avatars });
    await chrome.storage.local.set({ [AVATARS_KEY]: avatars });
  });

// A picture that can't be saved shows as a letter, so that is nothing to stop for.
export async function rememberAvatars(channels: PageChannel[]): Promise<void> {
  const found = channels.flatMap(({ id, avatar }) =>
    avatar && isShown(id) && state.avatars[id] !== avatar ? [[id, avatar]] : [],
  );
  if (found.length > 0) await changeAvatars(Object.fromEntries(found)).catch(() => {});
}

export const loadDescriptions = () => loadLocal<string>(DESCRIPTIONS_KEY);

// Only used to suggest groups: for the channel itself, and for others like the ones in its group.
export const rememberDescriptions = (found: PageChannel[]): Promise<void> =>
  navigator.locks.request("yousubs-descriptions", async () => {
    const saved = await loadDescriptions();
    const read = found.map(({ id, description }) => [id, description?.slice(0, LONGEST_DESCRIPTION)]);
    const all = Object.entries({ ...saved, ...Object.fromEntries(read) });
    const kept = all.filter(([id, text]) => text && state.library.channels[id]);
    if (kept.length === Object.keys(saved).length && kept.every(([id, text]) => saved[id] === text)) return;
    await chrome.storage.local.set({ [DESCRIPTIONS_KEY]: Object.fromEntries(kept) });
  });

export const rememberLastUploads = (found: Record<string, LastUpload>): Promise<void> =>
  navigator.locks.request("yousubs-last-uploads", async () => {
    const all = Object.entries({ ...(await loadLastUploads()), ...found });
    const lastUploads = Object.fromEntries(all.filter(([id]) => isShown(id)));
    setState({ lastUploads });
    await chrome.storage.local.set({ [LAST_UPLOADS_KEY]: lastUploads });
  });

// Kept out of the state, because it is large and only needed when a group's videos load.
type RememberedVideo = Omit<Video, "channel">;

export async function rememberedFeeds(channels: ChannelRef[]): Promise<Record<string, Video[]>> {
  const feeds = await loadLocal<RememberedVideo[]>(FEEDS_KEY);
  return Object.fromEntries(
    channels.flatMap((channel) => {
      const videos = feeds[channel.id];
      return videos ? [[channel.id, videos.map((video) => ({ ...video, channel }))]] : [];
    }),
  );
}

export const rememberFeeds = (found: Record<string, Video[]>): Promise<void> =>
  navigator.locks.request("yousubs-feeds", async () => {
    const bare = Object.entries(found).map(([id, videos]) => [id, videos.map(({ channel, ...video }) => video)]);
    const all = Object.entries({ ...(await loadLocal<RememberedVideo[]>(FEEDS_KEY)), ...Object.fromEntries(bare) });
    await chrome.storage.local.set({ [FEEDS_KEY]: Object.fromEntries(all.filter(([id]) => isShown(id))) });
  });

let newLengths: Record<string, string> = {};
let savingLengths = 0;

// The remembered videos are one large item, so lengths that are found shortly after each other are saved together.
export function rememberLengths(lengths: Record<string, string>): void {
  Object.assign(newLengths, lengths);
  savingLengths ||= window.setTimeout(() => void saveLengths().catch(() => {}), SAVE_LENGTHS_AFTER);
}

const saveLengths = (): Promise<void> =>
  navigator.locks.request("yousubs-feeds", async () => {
    const lengths = newLengths;
    newLengths = {};
    savingLengths = 0;
    const feeds = Object.entries(await loadLocal<RememberedVideo[]>(FEEDS_KEY)).map(([id, videos]) => [
      id,
      videos.map((video) => (lengths[video.id] ? { ...video, length: lengths[video.id] } : video)),
    ]);
    await chrome.storage.local.set({ [FEEDS_KEY]: Object.fromEntries(feeds) });
  });

export const currentState = (): State => state;
export const currentLibrary = (): Library => state.library;
export const newGroupId = (): string => crypto.randomUUID().slice(0, 8);
