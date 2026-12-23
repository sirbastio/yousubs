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

export async function start(): Promise<void> {
  const refresh = async () => setState({ library: await store.load() });
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === "sync") void refresh();
  });
  const saved = await chrome.storage.local.get(AVATARS_KEY);
  setState({ avatars: (saved[AVATARS_KEY] as Record<string, string> | undefined) ?? {} });
  await refresh();
}

export async function changeLibrary(change: (library: Library) => Library): Promise<boolean> {
  try {
    setState({ library: await store.update(change) });
    await forgetRemovedAvatars();
    return true;
  } catch (error) {
    showMessage((error as Error).message);
    return false;
  }
}

export async function rememberAvatars(channels: PageChannel[]): Promise<void> {
  const found = channels.filter((channel) => channel.avatar && state.avatars[channel.id] !== channel.avatar);
  if (found.length === 0) return;
  const avatars = { ...state.avatars, ...Object.fromEntries(found.map(({ id, avatar }) => [id, avatar as string])) };
  setState({ avatars });
  await chrome.storage.local.set({ [AVATARS_KEY]: avatars });
}

async function forgetRemovedAvatars(): Promise<void> {
  const saved = Object.entries(state.avatars);
  const kept = saved.filter(([id]) => state.library.channels[id]);
  if (kept.length === saved.length) return;
  const avatars = Object.fromEntries(kept);
  setState({ avatars });
  await chrome.storage.local.set({ [AVATARS_KEY]: avatars });
}

export const currentLibrary = (): Library => state.library;
export const newGroupId = (): string => crypto.randomUUID().slice(0, 8);
