import { UNSUBSCRIBE } from "./addresses";
import { askYouTube } from "./bridge";
import { type ChannelRef, endSubscriptions } from "./library";
import { changeLibrary, showMessage } from "./state";

const LOCK = "yousubs-unsubscribe";
const LONGEST_WAIT = 10_000;

function youTubeAccepts(channelId: string): Promise<boolean> {
  return new Promise((resolve) => {
    const finish = (accepted: boolean) => {
      requests.disconnect();
      clearTimeout(waiting);
      resolve(accepted);
    };
    const requests = new PerformanceObserver((list) => {
      const request = list.getEntries().find(({ name }) => name.includes(UNSUBSCRIBE));
      if (request) finish((request as PerformanceResourceTiming).responseStatus === 200);
    });
    const waiting = setTimeout(() => finish(false), LONGEST_WAIT);
    requests.observe({ type: "resource" });
    if (!askYouTube("unsubscribe", channelId)) finish(false);
  });
}

export async function unsubscribe(account: string, { id, name }: ChannelRef): Promise<void> {
  const accepted = await navigator.locks.request(LOCK, () => youTubeAccepts(id));
  if (accepted) await changeLibrary((library) => endSubscriptions(library, account, [id]));
  else showMessage(`Couldn't unsubscribe from ${name}. Try again.`);
}
