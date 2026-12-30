import { type Feed, type FeedResult, loadFeeds } from "./feed";
import type { ChannelRef } from "./library";
import { loadDescriptions, rememberFeeds, rememberedFeeds } from "./state";
import type { Topic } from "./topic-words";
import { guessTopics } from "./topics";

export interface TopicChannels {
  topic: Topic;
  channels: ChannelRef[];
  // Channels that fit another topic better.
  lessLikely: ChannelRef[];
}

const LONGEST_READ = 20_000;

export async function guessFromSaved(channels: ChannelRef[]) {
  const [descriptions, feeds] = await Promise.all([loadDescriptions(), rememberedFeeds(channels)]);
  const guess = ({ id, name }: ChannelRef, videos = feeds[id] ?? []): Topic[] =>
    guessTopics({ name, description: descriptions[id], titles: videos.map(({ title }) => title) });
  return { feeds, guess };
}

export function byTopic(channels: ChannelRef[], guess: (channel: ChannelRef) => Topic[]): TopicChannels[] {
  const found = new Map<Topic, TopicChannels>();
  for (const channel of channels) {
    guess(channel).forEach((topic, place) => {
      const about = found.get(topic) ?? { topic, channels: [], lessLikely: [] };
      (place === 0 ? about.channels : about.lessLikely).push(channel);
      found.set(topic, about);
    });
  }
  return [...found.values()]
    .filter(({ channels }) => channels.length > 0)
    .sort((a, b) => b.channels.length - a.channels.length);
}

interface Reading {
  read: (channel: ChannelRef) => Promise<Feed>;
  onProgress: (read: number, total: number) => void;
  signal: AbortSignal;
}

// Reads the feeds of the channels that what is saved doesn't settle, for as long as someone is likely to wait.
export async function suggestTopics(
  channels: ChannelRef[],
  { read, onProgress, signal }: Reading,
): Promise<{ topics: TopicChannels[]; unread: number }> {
  const { feeds, guess } = await guessFromSaved(channels);
  const unsure = channels.filter((channel) => !feeds[channel.id] && guess(channel).length === 0);
  let latest: FeedResult = { videos: [], fresh: {}, failed: [], waiting: unsure.length };
  if (unsure.length > 0) {
    const stop = AbortSignal.any([signal, AbortSignal.timeout(LONGEST_READ)]);
    const keep = (soFar: FeedResult) => {
      latest = soFar;
      if (!stop.aborted) onProgress(unsure.length - soFar.waiting, unsure.length);
    };
    onProgress(0, unsure.length);
    const stopped = new Promise<void>((resolve) => stop.addEventListener("abort", () => resolve()));
    await Promise.race([loadFeeds(unsure, read, { onProgress: keep, signal: stop }), stopped]);
    if (Object.keys(latest.fresh).length > 0) await rememberFeeds(latest.fresh).catch(() => {});
  }
  return {
    topics: byTopic(channels, (channel) => guess(channel, latest.fresh[channel.id])),
    unread: latest.failed.length + latest.waiting,
  };
}
