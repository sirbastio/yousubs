import { UNSUBSCRIBE } from "./addresses";
import { askYouTube } from "./bridge";
import { type ChannelRef, endSubscriptions, importSubscriptions } from "./library";
import { changeLibrary, currentState, rememberAvatars, showMessage } from "./state";
import { nameOrCount } from "./wording";

const LOCK = "yousubs-unsubscribe";
const LONGEST_WAIT = 10_000;
const MOST_REFUSALS = 3;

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

// Each may take as long as YouTube needs. When it refuses several, it's likely to refuse the rest too.
async function askYouTubeAbout(channels: ChannelRef[]): Promise<ChannelRef[]> {
  const refused: ChannelRef[] = [];
  for (const [index, channel] of channels.entries()) {
    if (refused.length === MOST_REFUSALS) return [...refused, ...channels.slice(index)];
    if (!(await youTubeAccepts(channel.id))) refused.push(channel);
  }
  return refused;
}

export async function unsubscribe(account: string, channels: ChannelRef[]): Promise<boolean> {
  const { avatars } = currentState();
  const remove = (gone: ChannelRef[]) =>
    changeLibrary((library) => endSubscriptions(library, account, gone.map(({ id }) => id)));
  const putBack = async (back: ChannelRef[]) => {
    const found = back.map(({ id, name }) => ({ id, name }));
    if (await changeLibrary((library) => importSubscriptions(library, account, found, false))) {
      await rememberAvatars(found.map((channel) => ({ ...channel, avatar: avatars[channel.id] ?? null })));
    }
  };
  if (!(await remove(channels))) return false;
  // YouTube is only asked once it's too late to undo, because subscribing again would lose the channel's bell setting.
  const askNow = async () => {
    const refused = await navigator.locks.request(LOCK, () => askYouTubeAbout(channels));
    // A refresh in the meantime puts the channels back.
    const accepted = channels.filter((channel) => !refused.includes(channel));
    if (accepted.length > 0) await remove(accepted);
    if (refused.length === 0) return;
    await putBack(refused);
    showMessage(`Couldn't unsubscribe from ${nameOrCount(refused)}. Try again.`);
  };
  showMessage(`Unsubscribing from ${nameOrCount(channels)}`, { undo: () => putBack(channels), otherwise: askNow });
  return true;
}
