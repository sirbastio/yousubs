import { type Feed, type FeedResult, type Video, loadFeeds } from "./feed";
import { type ChannelRef, type Library, channelsIn } from "./library";
import { LONGEST_DESCRIPTION, loadDescriptions, rememberFeeds, rememberedFeeds } from "./state";
import type { Topic } from "./topic-words";
import { type About, LIKELY, type Learned, guessTopics, saysNoTopic } from "./topics";
import type { PageChannel } from "./youtube-data";

export interface TopicChannels {
  topic: Topic;
  channels: ChannelRef[];
  // Channels that fit another topic better.
  lessLikely: ChannelRef[];
}

export interface SuggestedTopics {
  topics: TopicChannels[];
  // How many channels' videos couldn't be read.
  unread: number;
}

const LONGEST_READ = 20_000;

async function guessFromSaved(channels: ChannelRef[]) {
  const [descriptions, feeds] = await Promise.all([loadDescriptions(), rememberedFeeds(channels)]);
  const guess = ({ id, name }: ChannelRef, videos = feeds[id] ?? []): Topic[] =>
    guessTopics({ name, description: descriptions[id], titles: videos.map(({ title }) => title) });
  return { feeds, guess };
}

const FEWEST_TO_LEARN_FROM = 2;
// How much of a group a topic has to be. A menu only puts the group higher, while Suggest groups ticks the channels.
export const SOME = 1 / 4;
export const MOST = 1 / 2;

export async function learnGroups(library: Library, share: number): Promise<Learned> {
  const groups = library.groups
    .filter(({ name }) => saysNoTopic(name))
    .map(({ id }) => ({ id, channels: channelsIn(library, id) }));
  const { guess } = await guessFromSaved(groups.flatMap(({ channels }) => channels));
  return Object.fromEntries(
    groups.map(({ id, channels }) => {
      const found = channels.flatMap((channel) => guess(channel).slice(0, 1));
      const alike = (topic: Topic) => found.filter((one) => one === topic).length;
      const enough = (topic: Topic) => alike(topic) >= FEWEST_TO_LEARN_FROM && alike(topic) > found.length * share;
      return [id, [...new Set(found)].filter(enough)];
    }),
  );
}

const LONGEST_PAUSE = 2500;

// For the menu of one channel, which stays empty until this is done.
export async function likelyTopics(
  { id, name, description, tags }: PageChannel,
  read: (channel: ChannelRef) => Promise<About>,
): Promise<Topic[]> {
  const [descriptions, feeds] = await Promise.all([loadDescriptions(), rememberedFeeds([{ id, name }])]);
  const titles = (feeds[id] ?? []).map(({ title }) => title);
  const known = { name, description: description?.slice(0, LONGEST_DESCRIPTION) ?? descriptions[id], tags, titles };
  if (guessTopics(known).length > 0) return guessTopics(known, LIKELY);
  const tooLong = new Promise<null>((resolve) => setTimeout(() => resolve(null), LONGEST_PAUSE));
  const found = await Promise.race([read({ id, name }).catch(() => null), tooLong]);
  const about = found?.description?.slice(0, LONGEST_DESCRIPTION);
  const evidence = found ? { name, description: about ?? known.description, tags: found.tags ?? tags, titles: found.titles } : known;
  return guessTopics(evidence, LIKELY);
}

function byTopic(channels: ChannelRef[], guess: (channel: ChannelRef) => Topic[]): TopicChannels[] {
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
  readPage: (channel: ChannelRef) => Promise<Video[]>;
  onProgress: (read: number, total: number) => void;
  signal: AbortSignal;
}

// Reads the feeds of the channels that what is saved doesn't settle, for as long as someone is likely to wait.
export async function suggestTopics(
  channels: ChannelRef[],
  { read, readPage, onProgress, signal }: Reading,
): Promise<SuggestedTopics> {
  const { feeds, guess } = await guessFromSaved(channels);
  const unsure = channels.filter((channel) => !feeds[channel.id] && guess(channel).length === 0);
  let latest: FeedResult = { videos: [], fresh: {}, failed: [], waiting: unsure.length, settled: false };
  if (unsure.length > 0) {
    const stop = AbortSignal.any([signal, AbortSignal.timeout(LONGEST_READ)]);
    const keep = (soFar: FeedResult) => {
      latest = soFar;
      if (!stop.aborted) onProgress(unsure.length - soFar.waiting, unsure.length);
    };
    onProgress(0, unsure.length);
    const stopped = new Promise<void>((resolve) => stop.addEventListener("abort", () => resolve()));
    await Promise.race([loadFeeds(unsure, read, { readPage, onProgress: keep, signal: stop }), stopped]);
    if (Object.keys(latest.fresh).length > 0) await rememberFeeds(latest.fresh).catch(() => {});
  }
  return {
    topics: byTopic(channels, (channel) => guess(channel, latest.fresh[channel.id])),
    unread: latest.failed.length + latest.waiting,
  };
}
