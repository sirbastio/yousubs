import { accountCode } from "./account";
import { askYouTube } from "./bridge";
import { importSubscriptions, unsubscribedSince } from "./library";
import { currentLibrary, loadRefreshes, rememberAvatars, saveLibrary, saveRefresh, setState, showMessage } from "./state";
import { type SubscriptionList, readSubscriptions } from "./subscriptions";
import { refreshed } from "./wording";

const LOCK = "yousubs-refresh";
const HOUR = 60 * 60_000;
const DAY = 24 * HOUR;

async function fetchSubscriptions(accountId: string, sidebar: string[]): Promise<SubscriptionList | null> {
  try {
    const response = await fetch("/feed/channels");
    const list = response.ok ? readSubscriptions(await response.text(), sidebar) : null;
    return list?.account === accountId ? list : null;
  } catch {
    return null;
  }
}

async function refresh(chosen: boolean): Promise<void> {
  const { account: accountId, sidebar } = askYouTube("visitor", null) ?? { account: null, sidebar: [] };
  if (!accountId) {
    if (chosen) showMessage("Sign in to YouTube first, then refresh.");
    return;
  }
  const account = await accountCode(accountId);
  setState({ account });
  await navigator.locks.request(LOCK, async () => {
    const last = (await loadRefreshes())[account];
    if (!chosen && last && Date.now() < last.next) return;
    setState({ refreshing: true });
    const list = await fetchSubscriptions(accountId, sidebar);
    if (!list) {
      await saveRefresh(account, { next: Date.now() + HOUR, gone: last?.gone ?? [] });
      if (chosen) showMessage("Couldn't read your YouTube subscriptions. Reload the page and try again.");
      return;
    }
    let added = 0;
    const { problem } = await saveLibrary((library) => {
      added = list.channels.filter((channel) => !library.channels[channel.id]).length;
      return importSubscriptions(library, account, list.channels, list.complete);
    });
    if (problem) {
      await saveRefresh(account, { next: Date.now() + DAY, gone: last?.gone ?? [] });
      return showMessage(problem);
    }
    await rememberAvatars(list.channels);
    const listed = new Set(list.channels.map((channel) => channel.id));
    const gone = list.complete
      ? unsubscribedSince(currentLibrary(), account, list.channels).map((channel) => channel.id)
      : (last?.gone ?? []).filter((id) => !listed.has(id));
    await saveRefresh(account, { next: Date.now() + DAY, gone });
    if (chosen || (!last && added > 0)) showMessage(refreshed({ found: list.channels.length, added, complete: list.complete }));
  });
}

async function run(chosen: boolean): Promise<void> {
  try {
    await refresh(chosen);
  } catch {
    if (chosen) showMessage("Couldn't refresh your subscriptions. Reload the page and try again.");
  } finally {
    setState({ refreshing: false });
  }
}

export const refreshNow = (): Promise<void> => run(true);
export const refreshWhenDue = (): Promise<void> => run(false);
