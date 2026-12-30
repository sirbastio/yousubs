import { type ChannelRef, type Group, type Library, MAX_GROUP_NAME, addToGroup, channelsIn, createGroup, freeGroupName } from "./library";
import { MAX_CHANNEL_NAME, readName } from "./share";
import { CHANNEL_ID } from "./youtube-data";

export interface SavedGroup extends Group {
  channels: ChannelRef[];
}

const FORMAT = "yousubs-groups";
const VERSION = 1;
// Sync storage holds about 100 KB, but the file repeats a channel's name in each of its groups.
const MAX_SIZE = 5_000_000;
// Sync storage has room for about 275.
const MAX_GROUPS = 1000;
const GROUP_ID = /^[\da-f]{8}$/;
const ICON = /^[\w-]{1,40}$/;
const NOT_A_BACKUP = "This file isn't a YouSubs backup, or it's damaged. Nothing was changed.";
const TOO_NEW = "This file is from a newer version of YouSubs. Update YouSubs, then try again.";

// A name that importing would refuse must not spoil the whole file.
const safeName = ({ id, name }: ChannelRef): string => readName(name.slice(0, MAX_CHANNEL_NAME), MAX_CHANNEL_NAME) ?? id;

export function writeBackup(library: Library): string {
  const groups = library.groups.map(({ id, name, icon }) => ({
    id,
    name,
    icon,
    channels: Object.fromEntries(channelsIn(library, id).map((channel) => [channel.id, safeName(channel)])),
  }));
  return `${JSON.stringify({ format: FORMAT, version: VERSION, groups }, null, 2)}\n`;
}

export async function readBackup(file: Blob): Promise<SavedGroup[]> {
  const data = await parse(file).catch(() => null);
  if (!isRecord(data) || data.format !== FORMAT) throw new Error(NOT_A_BACKUP);
  if (typeof data.version === "number" && data.version > VERSION) throw new Error(TOO_NEW);
  const { version, groups } = data;
  if (version !== VERSION || !Array.isArray(groups) || groups.length > MAX_GROUPS) throw new Error(NOT_A_BACKUP);
  return groups.map(readGroup);
}

async function parse(file: Blob): Promise<unknown> {
  if (file.size > MAX_SIZE) return null;
  return JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer()));
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const matches = (value: unknown, pattern: RegExp): value is string => typeof value === "string" && pattern.test(value);

function readGroup(saved: unknown): SavedGroup {
  if (!isRecord(saved) || !isRecord(saved.channels)) throw new Error(NOT_A_BACKUP);
  const { id, icon } = saved;
  const name = readName(saved.name, MAX_GROUP_NAME);
  if (!name || !matches(id, GROUP_ID) || (icon !== undefined && !matches(icon, ICON))) throw new Error(NOT_A_BACKUP);
  const channels = Object.entries(saved.channels).map(([channelId, savedName]) => {
    const channelName = readName(savedName, MAX_CHANNEL_NAME);
    if (!channelName || !CHANNEL_ID.test(channelId)) throw new Error(NOT_A_BACKUP);
    return { id: channelId, name: channelName };
  });
  return { id, name, ...(icon && { icon }), channels };
}

export function importGroups(library: Library, saved: SavedGroup[]): Library {
  const savedIds = new Set(saved.map(({ id }) => id));
  return saved.reduce((before, { channels, ...group }) => {
    const sameName = ({ id, name }: Group) => !savedIds.has(id) && name.toLowerCase() === group.name.toLowerCase();
    const existing = before.groups.find(({ id }) => id === group.id) ?? before.groups.find(sameName);
    const { id } = existing ?? group;
    const next = existing ? before : createGroup(before, { ...group, name: freeGroupName(before, group.name) });
    const missing = channels
      .filter((channel) => !before.channels[channel.id]?.groupIds.includes(id))
      .map((channel) => ({ ...channel, name: before.channels[channel.id]?.name ?? channel.name }));
    return addToGroup(next, missing, id);
  }, library);
}

const count = (number: number, thing: string): string => `${number} ${thing}${number === 1 ? "" : "s"}`;

export function whatWasAdded(before: Library, after: Library): string {
  const groups = after.groups.length - before.groups.length;
  const channels = Object.values(after.channels).filter(({ id, groupIds }) =>
    before.groups.some((group) => groupIds.includes(group.id) && !before.channels[id]?.groupIds.includes(group.id)),
  ).length;
  if (groups === 0 && channels === 0) return "Nothing to add. You already have everything in this file.";
  const toExisting = `${count(channels, "channel")} to groups you already had`;
  if (channels === 0) return `Added ${count(groups, "group")}.`;
  return groups === 0 ? `Added ${toExisting}.` : `Added ${count(groups, "group")}, and ${toExisting}.`;
}
