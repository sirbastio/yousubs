import { UNSUBSCRIBE } from "./addresses";
import { askYouTube } from "./bridge";
import { type ChannelRef, endSubscriptions, importSubscriptions } from "./library";
import { changeLibrary, currentState, rememberAvatars, showMessage } from "./state";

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
  const avatar = currentState().avatars[id] ?? null;
  const remove = () => changeLibrary((library) => endSubscriptions(library, account, [id]));
  const putBack = async () => {
    if (await changeLibrary((library) => importSubscriptions(library, account, [{ id, name }], false))) {
      await rememberAvatars([{ id, name, avatar }]);
    }
  };
  if (!(await remove())) return;
  // YouTube is only asked once it's too late to undo, because subscribing again would lose the channel's bell setting.
  const askNow = async () => {
    const accepted = await navigator.locks.request(LOCK, () => youTubeAccepts(id));
    // A refresh in the meantime puts the channel back.
    if (accepted) return void (await remove());
    await putBack();
    showMessage(`Couldn't unsubscribe from ${name}. Try again.`);
  };
  showMessage(`Unsubscribing from ${name}`, { undo: putBack, otherwise: askNow });
}
