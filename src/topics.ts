import type { Group } from "./library";
import { simplify } from "./search";
import { type Topic, topics } from "./topic-words";

// What a channel's page or feed says about it.
export interface About {
  description?: string | undefined;
  // What the channel calls itself to YouTube's search.
  tags?: string | undefined;
  titles?: string[];
}

export interface Evidence extends About {
  name: string;
}

interface Worth {
  strong: number;
  weak: number;
}

const NAME: Worth = { strong: 5, weak: 2 };
const DESCRIPTION: Worth = { strong: 3, weak: 1 };
// Among several topics, a description tends to name the main one first: "math, or adjacent fields like physics".
const NAMED_FIRST = 1;
const ALL_TITLES: Worth = { strong: 6, weak: 2 };
// Some channels list hundreds of tags.
const MOST_FROM_TAGS = 6;
const FEWEST_TITLES = 3;
// A channel that does many things can still be about one of them.
const OFTEN = { titles: 5, worth: 2 };
interface Certainty {
  enough: number;
  lead: number;
}
const SURE: Certainty = { enough: 4, lead: 2 };
// Enough for the Group menu, where the user picks: one plain word in a third of the titles, or a hint of it elsewhere.
export const LIKELY: Certainty = { enough: 1, lead: 0 };
// Next to a topic this much likelier, another one is noise.
const TIMES_LIKELIER = 3;

// Letters and digits of the Latin, Cyrillic, Arabic and Hindi scripts, as plain ranges because \p{Script} is slow here.
// Japanese, Korean and Chinese put no spaces between words, so there a word may start and end anywhere.
const SPACED = "[0-9A-Z\u00c0-\u024f\u0400-\u052f\u0620-\u06ff\u0900-\u097f]";

function finder(words: string): RegExp {
  const parts = simplify(words)
    .split(" ")
    .map((word) => word.replaceAll(".", "\\.").replaceAll("_", "[ -]").replace(/\*$/, `${SPACED}*`));
  return new RegExp(`(?<!${SPACED})(?:${parts.join("|")})(?!${SPACED})`, "g");
}

interface Finders {
  topic: Topic;
  names: RegExp;
  strong: RegExp;
  weak: RegExp;
}

let compiled: Finders[] | undefined;
const finders = (): Finders[] =>
  (compiled ??= topics.map((topic) => ({
    topic,
    names: finder(`${topic.name.replace(" ", "_")} ${topic.aka}`),
    strong: finder(topic.strong),
    weak: finder(topic.weak),
  })));

// YouTube makes channels with this ending for musicians, whatever their names suggest.
const MADE_FOR_MUSIC = / - Topic$/;

const count = (words: RegExp, text: string): number => new Set(text.match(words)).size;

// Some names run their words together: TechLinked.
const spaced = (name: string): string => `${name}\n${name.replace(/(\p{Ll})(\p{Lu})/gu, "$1 $2")}`;

export const isRelated = (one: Topic, other: Topic): boolean => one.partOf === other.name || other.partOf === one.name;

// The likeliest topic comes first. With no clear first there is no guess at all.
export function guessTopics({ name, description = "", tags = "", titles = [] }: Evidence, { enough, lead } = SURE): Topic[] {
  if (MADE_FOR_MUSIC.test(name)) return topics.filter((topic) => topic.name === "Music");
  const texts = { name: simplify(spaced(name)), description: simplify(description), tags: simplify(tags), titles: titles.map(simplify) };
  const music = finders().find(({ topic }) => topic.name === "Music")!;
  // The Zelda theme on a harp is music, not gaming.
  const played = texts.titles.map((title) => count(music.strong, title) > 0);
  const places = finders().map(({ strong }) => texts.description.search(strong));
  const named = places.filter((place) => place >= 0);
  const earliest = named.length > 1 ? Math.min(...named) : undefined;
  const ranked = finders()
    .map(({ topic, strong, weak }, index) => {
      const score = (text: string, worth: Worth) => count(strong, text) * worth.strong + count(weak, text) * worth.weak;
      const ofTitles = texts.titles.map((title, index) => {
        if (count(strong, title) === 0) return count(weak, title) > 0 ? ALL_TITLES.weak : 0;
        return played[index] && topic !== music.topic ? ALL_TITLES.weak : ALL_TITLES.strong;
      });
      const fromTitles = ofTitles.reduce((sum, one) => sum + one, 0) / Math.max(FEWEST_TITLES, titles.length);
      const fromTags = Math.min(MOST_FROM_TAGS, score(texts.tags, DESCRIPTION));
      const often = ofTitles.filter((one) => one === ALL_TITLES.strong).length >= OFTEN.titles ? OFTEN.worth : 0;
      const first = places[index] === earliest ? NAMED_FIRST : 0;
      return { topic, score: score(texts.name, NAME) + score(texts.description, DESCRIPTION) + fromTags + first + fromTitles + often };
    })
    .sort((a, b) => b.score - a.score);
  const first = ranked[0]!;
  const second = ranked.find(({ topic }) => topic !== first.topic && !isRelated(topic, first.topic))!;
  if (first.score - second.score < lead) return [];
  return ranked.filter(({ score }) => score >= Math.max(enough, first.score / TIMES_LIKELIER)).map(({ topic }) => topic);
}

export const guessTopic = (evidence: Evidence): Topic | null => guessTopics(evidence)[0] ?? null;

const namedIn = (name: string) => finders().filter(({ names }) => count(names, simplify(name)) > 0);

// As with Study or Favourites.
export const saysNoTopic = (name: string): boolean => namedIn(name).length === 0 && !guessTopic({ name });

// What groups are about by the channels in them, by group ID.
export type Learned = Record<string, Topic[]>;

// A group on part of a topic, such as Football, doesn't stand for all of it.
function topicOf({ name, icon }: Group): Topic | undefined {
  const named = namedIn(name);
  if (named.length > 0) return named.length === 1 ? named[0]!.topic : undefined;
  return guessTopic({ name }) ? undefined : topics.find((topic) => topic.icon === icon);
}

export const groupOn = (groups: Group[], topic: Topic, learned: Learned = {}): Group | undefined =>
  groups.find(({ name }) => simplify(name.trim()) === simplify(topic.name)) ??
  groups.find((group) => topicOf(group) === topic) ??
  groups.find(({ id }) => learned[id]?.includes(topic));

export const groupsOn = (groups: Group[], topic: Topic, learned: Learned): Group[] => {
  const first = groupOn(groups, topic);
  return [...(first ? [first] : []), ...groups.filter((group) => group !== first && learned[group.id]?.includes(topic))];
};
