import { useEffect, useState } from "preact/hooks";
import { type Library, emptyLibrary } from "./library";
import type { LastUpload } from "./quiet";
import { createStore } from "./store";
import type { PageChannel } from "./youtube-data";

interface State {
  library: Library;
  avatars: Record<string, string>;
  lastUploads: Record<string, LastUpload>;
  message: string | null;
  account: string | null;
  refreshes: Record<string, Refresh>;
  groupsOpen: boolean;
}

export interface Refresh {
  read: number;
  failed: boolean;
  gone: string[];
  partial: boolean;
  problem: string | null;
}

const AVATARS_KEY = "avatars";
const LAST_UPLOADS_KEY = "lastUploads";
const REFRESHES_KEY = "refreshes";
const GROUPS_OPEN_KEY = "groupsOpen";
const MESSAGE_TIME = 8000;

const store = createStore({
  get: () => chrome.storage.sync.get(null),
  set: (items) => chrome.storage.sync.set(items),
});

let state: State = {
  library: emptyLibrary,
  avatars: {},
  lastUploads: {},
  message: null,
  account: null,
  refreshes: {},
  groupsOpen: true,
};
const listeners = new Set<() => void>();
let messageTimer = 0;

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

export function showMessage(message: string | null): void {
  clearTimeout(messageTimer);
  setState({ message });
  if (message) messageTimer = window.setTimeout(() => setState({ message: null }), MESSAGE_TIME);
}

async function loadLocal<T>(key: string): Promise<Record<string, T>> {
  return ((await chrome.storage.local.get(key))[key] as Record<string, T> | undefined) ?? {};
}

const loadAvatars = () => loadLocal<string>(AVATARS_KEY);
const loadLastUploads = () => loadLocal<LastUpload>(LAST_UPLOADS_KEY);
export const loadRefreshes = () => loadLocal<Refresh>(REFRESHES_KEY);

async function loadGroupsOpen(): Promise<boolean> {
  return (await chrome.storage.local.get(GROUPS_OPEN_KEY))[GROUPS_OPEN_KEY] !== false;
}

export async function setGroupsOpen(groupsOpen: boolean): Promise<void> {
  setState({ groupsOpen });
  await chrome.storage.local.set({ [GROUPS_OPEN_KEY]: groupsOpen });
}

export async function saveRefresh(account: string, refresh: Refresh): Promise<void> {
  const refreshes = { ...(await loadRefreshes()), [account]: refresh };
  await chrome.storage.local.set({ [REFRESHES_KEY]: refreshes });
  setState({ refreshes });
}

export async function start(): Promise<void> {
  const refresh = async () => setState({ library: await store.load() });
  const refreshLocal = async () =>
    setState({
      avatars: await loadAvatars(),
      lastUploads: await loadLastUploads(),
      refreshes: await loadRefreshes(),
      groupsOpen: await loadGroupsOpen(),
    });
  chrome.storage.onChanged.addListener(async (_changes, area) => {
    if (area === "sync") await refresh();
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
  if (Object.keys(state.avatars).some((id) => !isShown(id))) await changeAvatars({});
  if (Object.keys(state.lastUploads).some((id) => !isShown(id))) await rememberLastUploads({});
  return { problem: null };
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

export async function rememberAvatars(channels: PageChannel[]): Promise<void> {
  const found = channels.filter(({ id, avatar }) => avatar && isShown(id) && state.avatars[id] !== avatar);
  if (found.length > 0) await changeAvatars(Object.fromEntries(found.map(({ id, avatar }) => [id, avatar as string])));
}

export const rememberLastUploads = (found: Record<string, LastUpload>): Promise<void> =>
  navigator.locks.request("yousubs-last-uploads", async () => {
    const all = Object.entries({ ...(await loadLastUploads()), ...found });
    const lastUploads = Object.fromEntries(all.filter(([id]) => isShown(id)));
    setState({ lastUploads });
    await chrome.storage.local.set({ [LAST_UPLOADS_KEY]: lastUploads });
  });

export const currentLibrary = (): Library => state.library;
export const newGroupId = (): string => crypto.randomUUID().slice(0, 8);
