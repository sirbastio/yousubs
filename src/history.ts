import { accountCode } from "./account";
import { onOpening } from "./refresh";
import { changeWatched, loadWatched } from "./state";
import { neverRead, readHistory, waitToRead, withLatest } from "./watched";

const LOCK = "yousubs-history";

async function fetchWatched(account: string): Promise<string[] | null> {
  try {
    const response = await fetch("/feed/history");
    const history = response.ok ? readHistory(await response.text()) : null;
    return history && (await accountCode(history.account)) === account ? history.ids : null;
  } catch {
    return null;
  }
}

const readWhenAllowed = (account: string): Promise<number> =>
  navigator.locks.request(LOCK, async () => {
    const last = (await loadWatched())[account] ?? neverRead;
    if (last.off) return 0;
    const wait = waitToRead(last, Date.now());
    if (wait > 0) return wait;
    const read = Date.now();
    const latest = await fetchWatched(account);
    // The switch may have been turned off meanwhile. Then nothing may be kept.
    await changeWatched((watched) => {
      const known = watched[account] ?? neverRead;
      if (known.off) return watched;
      return { ...watched, [account]: { ids: withLatest(known.ids, latest ?? []), read, failed: latest === null } };
    });
    return 0;
  });

export function readHistoryWhileOpen(account: string): () => void {
  let reading = false;
  let left = false;
  let waiting = 0;
  const read = async () => {
    if (reading) return;
    reading = true;
    clearTimeout(waiting);
    const wait = await readWhenAllowed(account).catch(() => 0);
    reading = false;
    if (wait > 0 && !left) waiting = window.setTimeout(readIfVisible, wait);
  };
  const readIfVisible = () => {
    if (document.visibilityState === "visible") void read();
  };
  const stop = onOpening(() => void read());
  return () => {
    left = true;
    clearTimeout(waiting);
    stop();
  };
}
