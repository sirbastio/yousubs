import { accountCode } from "./account";
import { askYouTube } from "./bridge";
import { importSubscriptions, unsubscribedSince } from "./library";
import { currentLibrary, loadRefreshes, rememberAvatars, saveLibrary, saveRefresh, setState } from "./state";
import { type SubscriptionList, readSubscriptions } from "./subscriptions";

const LOCK = "yousubs-refresh";
const READ_EVERY = 60 * 60_000;
const SUBSCRIBING = "/youtubei/v1/subscription/";
const TIME_TO_REGISTER = 3000;

async function fetchSubscriptions(accountId: string, sidebar: string[]): Promise<SubscriptionList | null> {
  try {
    const response = await fetch("/feed/channels");
    const list = response.ok ? readSubscriptions(await response.text(), sidebar) : null;
    return list?.account === accountId ? list : null;
  } catch {
    return null;
  }
}

async function refresh(due: (lastRead: number) => boolean): Promise<void> {
  const { account: accountId, sidebar } = askYouTube("visitor", null) ?? { account: null, sidebar: [] };
  if (!accountId) return;
  const account = await accountCode(accountId);
  setState({ account });
  await navigator.locks.request(LOCK, async () => {
    const last = (await loadRefreshes())[account];
    if (last && !due(last.read)) return;
    const read = Date.now();
    const before = { gone: last?.gone ?? [], partial: last?.partial ?? false, problem: null };
    const list = await fetchSubscriptions(accountId, sidebar);
    if (!list) return saveRefresh(account, { ...before, read });
    const { problem } = await saveLibrary((library) =>
      importSubscriptions(library, account, list.channels, list.complete),
    );
    if (problem) return saveRefresh(account, { ...before, read, problem });
    await rememberAvatars(list.channels);
    const listed = new Set(list.channels.map((channel) => channel.id));
    const gone = list.complete
      ? unsubscribedSince(currentLibrary(), account, list.channels).map((channel) => channel.id)
      : before.gone.filter((id) => !listed.has(id));
    await saveRefresh(account, { read, gone, partial: list.more, problem: null });
  });
}

const quietly = (work: Promise<void>): Promise<void> => work.catch(() => {});

export const refreshWhenDue = (): Promise<void> => quietly(refresh((lastRead) => !(Date.now() < lastRead + READ_EVERY)));

export function refreshOnSubscribing(): void {
  let waiting = 0;
  new PerformanceObserver((requests) => {
    if (!requests.getEntries().some(({ name }) => name.includes(SUBSCRIBING))) return;
    clearTimeout(waiting);
    waiting = window.setTimeout(() => void quietly(refresh(() => true)), TIME_TO_REGISTER);
  }).observe({ type: "resource" });
}
