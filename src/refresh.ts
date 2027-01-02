import { accountCode } from "./account";
import { SUBSCRIPTION_CHANGES } from "./addresses";
import { UNSUBSCRIBED, askYouTube, browseYouTube } from "./bridge";
import { type LastRead, withFailure, withList } from "./latest";
import { endSubscriptions, groupsOf, importSubscriptions, unsubscribedSince } from "./library";
import {
  changeLatest,
  currentLibrary,
  loadLatest,
  loadRefreshes,
  rememberAvatars,
  rememberDescriptions,
  saveLibrary,
  saveRefresh,
  setState,
} from "./state";
import {
  type SignedInPage,
  type SubscriptionList,
  readLatestVideos,
  readRest,
  readSubscriptions,
  stillOwed,
} from "./subscriptions";
import { HOUR, MINUTE } from "./time";

const LOCK = "yousubs-refresh";
const LATEST_LOCK = "yousubs-read-latest";
const WHEN_OPENING = MINUTE;
const WHILE_BROWSING = 10 * MINUTE;
const AFTER_FAILING = HOUR;
const WHOLE_LIST = HOUR;
const TIME_TO_REGISTER = 3000;

async function fetchPage<Page extends SignedInPage>(
  address: string,
  accountId: string,
  read: (html: string) => Page | null,
): Promise<Page | null> {
  try {
    const response = await fetch(address);
    const page = response.ok ? read(await response.text()) : null;
    return page?.account === accountId ? page : null;
  } catch {
    return null;
  }
}

const isRecent = ({ read, failed }: LastRead, every: number): boolean =>
  Date.now() < read + (failed ? AFTER_FAILING : every);

async function refreshLatest(accountId: string, account: string): Promise<void> {
  if (currentLibrary().groups.length === 0) return;
  await navigator.locks.request(LATEST_LOCK, async () => {
    const last = (await loadLatest())[account];
    if (last && isRecent(last, WHILE_BROWSING)) return;
    const read = Date.now();
    const page = await fetchPage("/feed/subscriptions", accountId, readLatestVideos);
    await changeLatest(account, (before) =>
      page ? withList(before, currentLibrary().groups, page.videos, read) : withFailure(before, read),
    );
  });
}

async function refresh(every: number): Promise<void> {
  const { account: accountId, sidebar } = askYouTube("visitor", null) ?? { account: null, sidebar: [] };
  if (!accountId) return;
  const account = await accountCode(accountId);
  setState({ account });
  await navigator.locks.request(LOCK, async () => {
    const last = (await loadRefreshes())[account];
    if (last && every > 0 && isRecent(last, every)) return;
    const read = Date.now();
    const { gone: goneBefore = [], partial = false, readAll } = last ?? {};
    const before = { gone: goneBefore, partial, problem: null, readAll, goBackTo: last?.goBackTo };
    const page = await fetchPage("/feed/channels", accountId, (html) => readSubscriptions(html, sidebar));
    if (!page) return saveRefresh(account, { ...before, read, failed: true });
    const goBackTo = stillOwed(page, last?.goBackTo);
    const isDue = every === 0 || goBackTo !== undefined || !readAll || read > readAll + WHOLE_LIST;
    // Someone looking at the list would see it change its order.
    const readsAll = page.cutOff && isDue && location.pathname !== "/feed/channels";
    const keep = async (list: SubscriptionList): Promise<void> => {
      const { problem } = await saveLibrary((library) =>
        importSubscriptions(library, account, list.channels, list.complete),
      );
      if (problem) return saveRefresh(account, { ...before, read, failed: true, problem, goBackTo: list.goBackTo ?? goBackTo });
      await rememberAvatars(list.channels);
      await rememberDescriptions(list.channels);
      const listed = new Set(list.channels.map((channel) => channel.id));
      const gone = list.complete
        ? unsubscribedSince(currentLibrary(), account, list.channels).map((channel) => channel.id)
        : before.gone.filter((id) => !listed.has(id));
      await saveRefresh(account, {
        read,
        failed: false,
        gone,
        partial: page.cutOff && !readsAll ? partial || !readAll : list.cutOff,
        problem: null,
        readAll: readsAll ? read : readAll,
        goBackTo: readsAll ? list.goBackTo : goBackTo,
      });
    };
    if (!readsAll) return keep(page);
    if (!readAll) {
      // The first time there is nothing to look at yet, so what the page has is shown while the rest is read.
      await saveLibrary((library) => importSubscriptions(library, account, page.channels, false));
      await rememberAvatars(page.channels);
    }
    await readRest(page, sidebar, {
      ask: browseYouTube,
      goBackTo,
      onSwitch: (from) => saveRefresh(account, { read: 0, failed: false, ...before, goBackTo: from }),
      onRead: keep,
    });
  });
  await refreshLatest(accountId, account);
}

const quietly = (work: Promise<void>): Promise<void> => work.catch(() => {});

export const refreshWhileBrowsing = (): Promise<void> => quietly(refresh(WHILE_BROWSING));

export function onOpening(run: () => void): () => void {
  const opened = () => {
    if (document.visibilityState === "visible") run();
  };
  document.addEventListener("visibilitychange", opened);
  window.addEventListener("focus", opened);
  opened();
  return () => {
    document.removeEventListener("visibilitychange", opened);
    window.removeEventListener("focus", opened);
  };
}

export function refreshOnOpening(): void {
  onOpening(() => void quietly(refresh(WHEN_OPENING)));
}

// A refresh takes seconds, and never comes when the tab is closed first. Grouped channels wait for it all the same,
// because the user is asked about those.
async function dropUngrouped(channelIds: string[]): Promise<void> {
  const accountId = askYouTube("visitor", null)?.account;
  if (!accountId) return;
  const account = await accountCode(accountId);
  const drop = () =>
    saveLibrary((library) =>
      endSubscriptions(library, account, channelIds.filter((id) => groupsOf(library, id).length === 0)),
    );
  await drop();
  // A refresh that was already reading the list puts them back.
  await navigator.locks.request(LOCK, drop);
}

export function refreshOnSubscribing(): void {
  document.addEventListener(UNSUBSCRIBED, (event) => {
    void quietly(dropUngrouped(JSON.parse((event as CustomEvent<string>).detail)));
  });
  let waiting = 0;
  new PerformanceObserver((requests) => {
    if (!requests.getEntries().some(({ name }) => name.includes(SUBSCRIPTION_CHANGES))) return;
    clearTimeout(waiting);
    waiting = window.setTimeout(() => void quietly(refresh(0)), TIME_TO_REGISTER);
  }).observe({ type: "resource" });
}
