import { beforeEach, expect, test, vi } from "vitest";
import type { Feed } from "../src/feed";
import { addToGroup, createGroup, importSubscriptions } from "../src/library";
import { loadDescriptions, rememberDescriptions, rememberFeeds, saveLibrary } from "../src/state";
import { MOST, SOME, learnGroups, likelyTopics, suggestTopics } from "../src/suggest";
import { groupsOn } from "../src/topics";

let saved: Record<string, Record<string, unknown>>;
const area = (name: string) => ({
  get: async (key: string | null) => structuredClone(key ? { [key]: saved[name]![key] } : saved[name]),
  set: async (items: object) => void Object.assign(saved[name]!, structuredClone(items)),
});

const channels = [
  { id: "news", name: "Evening News" },
  { id: "beans", name: "Beans" },
  { id: "chess", name: "Knight Moves" },
  { id: "quiet", name: "Quiet One" },
];
const video = (title: string, id: string) => ({
  id: title,
  title,
  published: 1,
  views: 0,
  isShort: false,
  channel: channels.find((channel) => channel.id === id)!,
});

beforeEach(async () => {
  saved = { sync: {}, local: {} };
  vi.stubGlobal("chrome", { storage: { sync: area("sync"), local: area("local") } });
  await saveLibrary(() => importSubscriptions({ groups: [], channels: {} }, "a", channels, true));
});

const noPage = () => Promise.reject(new Error("no page"));

const suggest = async (read: (id: string) => Promise<Feed>) => {
  const progress: string[] = [];
  const { topics, unread } = await suggestTopics(channels, {
    read: ({ id }) => read(id),
    readPage: noPage,
    onProgress: (read, total) => progress.push(`${read}/${total}`),
    signal: new AbortController().signal,
  });
  const names = topics.map(({ topic, channels }) => [topic.name, ...channels.map(({ id }) => id)]);
  return { names, progress, unread };
};

test("only channels that nothing saved settles are read, and what is read is saved", async () => {
  await rememberDescriptions([{ ...channels[1]!, avatar: null, description: "Coffee and espresso, every week." }]);
  const asked: string[] = [];
  const { names, progress, unread } = await suggest(async (id) => {
    asked.push(id);
    const titles = id === "chess" ? ["Chess openings", "Best chess traps", "My chess set"] : ["Hello", "A walk", "Rain"];
    return { videos: titles.map((title) => video(title, id)), complete: true };
  });
  expect(asked).toEqual(["chess", "quiet"]);
  expect(names).toEqual([["News", "news"], ["Cooking", "beans"], ["Chess", "chess"]]);
  expect(progress).toEqual(["0/2", "1/2", "2/2"]);
  expect(unread).toBe(0);
  expect(Object.keys(saved.local!.feeds as object)).toEqual(["chess", "quiet"]);

  const again = await suggest(() => Promise.reject(new Error("asked again")));
  expect(again.names).toEqual(names);
});

test("when YouTube doesn't answer, it stops after a while with what the names say", async () => {
  vi.spyOn(AbortSignal, "timeout").mockReturnValue(AbortSignal.abort());
  const { names, unread } = await suggest(() => new Promise(() => {}));
  expect(names).toEqual([["News", "news"]]);
  expect(unread).toBe(3);
  vi.restoreAllMocks();
});

test("a description goes when its channel leaves YouSubs", async () => {
  await rememberDescriptions(channels.map((channel) => ({ ...channel, avatar: null, description: "x".repeat(500) })));
  expect((await loadDescriptions()).news).toHaveLength(200);
  await saveLibrary((library) => addToGroup(createGroup(library, { id: "g", name: "G" }), [channels[0]!], "g"));
  expect(Object.keys(await loadDescriptions())).toEqual(["news", "beans", "chess", "quiet"]);
  await saveLibrary((library) => importSubscriptions(library, "a", channels.slice(0, 2), true));
  expect(Object.keys(await loadDescriptions())).toEqual(["news", "beans"]);
  await rememberDescriptions(channels.slice(0, 2).map((channel) => ({ ...channel, avatar: null })));
  expect(await loadDescriptions()).toEqual({});
  expect(JSON.stringify(saved.sync)).not.toContain("xxx");
});

test("a group whose name says nothing is about what the channels in it are about", async () => {
  const people = [
    ["a", "Anna", "Calculus and algebra lessons."],
    ["b", "Ben", "Geometry and maths, explained simply."],
    ["c", "Cleo", "Physics and chemistry for school."],
    ["d", "Dan", "Physics experiments."],
    ["e", "Eve", "Chess openings and chess traps."],
  ].map(([id, name, description]) => ({ id: id!, name: name!, avatar: null, description: description! }));
  const study = { id: "study", name: "Study", icon: "learning" };
  const football = { id: "football", name: "Football" };
  const groups = createGroup(createGroup({ groups: [], channels: {} }, study), football);
  const library = addToGroup(addToGroup(groups, people, "study"), people, "football");
  await saveLibrary(() => library);
  await rememberDescriptions(people);
  await rememberFeeds({});
  const names = async (share: number) =>
    Object.fromEntries(Object.entries(await learnGroups(library, share)).map(([id, topics]) => [id, topics.map(({ name }) => name)]));
  expect(await names(SOME)).toEqual({ study: ["Maths", "Science"] });
  expect(await names(MOST)).toEqual({ study: [] });

  const learned = await learnGroups(library, SOME);
  const topics = await likelyTopics({ id: "x", name: "3Blue1Brown", avatar: null, description: "Topics in math." }, noPage);
  expect(topics.flatMap((topic) => groupsOn(library.groups, topic, learned)).map(({ name }) => name)).toEqual(["Study"]);
});

test("the Group button reads a channel's page when what is known doesn't settle the topic", async () => {
  const andrew = { id: "andrew", name: "Andrew Smith", avatar: null };
  const titles = ["How I would learn programming", "Day in the life of a developer", "I quit my job", "The best desk"];
  const read = vi.fn(async () => ({ titles }));
  expect((await likelyTopics(andrew, read))[0]?.name).toBe("Coding");

  read.mockClear();
  const [topic] = await likelyTopics({ ...andrew, description: "Software engineer sharing coding tips." }, read);
  expect(topic?.name).toBe("Coding");
  expect(read).not.toHaveBeenCalled();
});

test("a channel's own tags count", async () => {
  const nick = { id: "nick", name: "Nick DiGiovanni", avatar: null, description: "Subscribe before everyone else" };
  const read = async () => ({ titles: ["Last To Stop", "10 Levels"], tags: 'Chef Cooking Food "Healthy Recipe" Grill' });
  expect((await likelyTopics(nick, read))[0]?.name).toBe("Cooking");
});

test("a name is enough when no page can be read", async () => {
  expect((await likelyTopics({ id: "x", name: "Andy Cooks", avatar: null }, noPage))[0]?.name).toBe("Cooking");
});

test("a page that fails leaves no suggestion", async () => {
  expect(await likelyTopics({ id: "x", name: "Quiet", avatar: null }, noPage)).toEqual([]);
});
