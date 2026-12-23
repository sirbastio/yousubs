import { useEffect, useState } from "preact/hooks";
import { type Library, emptyLibrary } from "./library";
import { createStore } from "./store";
import type { PageChannel } from "./youtube-data";

interface State {
  library: Library;
  avatars: Record<string, string>;
  message: string | null;
}

const AVATARS_KEY = "avatars";
const MESSAGE_TIME = 8000;

const store = createStore({
  get: () => chrome.storage.sync.get(null),
  set: (items) => chrome.storage.sync.set(items),
});

let state: State = { library: emptyLibrary, avatars: {}, message: null };
const listeners = new Set<() => void>();
let messageTimer = 0;

function setState(change: Partial<State>): void {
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

const loadAvatars = async (): Promise<Record<string, string>> =>
  ((await chrome.storage.local.get(AVATARS_KEY))[AVATARS_KEY] as Record<string, string> | undefined) ?? {};

export async function start(): Promise<void> {
  const refresh = async () => setState({ library: await store.load() });
  chrome.storage.onChanged.addListener(async (_changes, area) => {
    if (area === "sync") await refresh();
    if (area === "local") setState({ avatars: await loadAvatars() });
  });
  setState({ avatars: await loadAvatars() });
  await refresh();
}

export async function saveLibrary(change: (library: Library) => Library): Promise<{ problem: string | null }> {
  try {
    setState({ library: await store.update(change) });
  } catch (error) {
    return { problem: (error as Error).message };
  }
  if (Object.keys(state.avatars).some((id) => !state.library.channels[id])) await changeAvatars({});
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
    const avatars = Object.fromEntries(all.filter(([id]) => state.library.channels[id]));
    setState({ avatars });
    await chrome.storage.local.set({ [AVATARS_KEY]: avatars });
  });

export async function rememberAvatars(channels: PageChannel[]): Promise<void> {
  const found = channels.filter(({ id, avatar }) => avatar && state.avatars[id] !== avatar);
  if (found.length > 0) await changeAvatars(Object.fromEntries(found.map(({ id, avatar }) => [id, avatar as string])));
}

export const currentLibrary = (): Library => state.library;
export const newGroupId = (): string => crypto.randomUUID().slice(0, 8);
