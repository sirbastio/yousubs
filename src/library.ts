export interface ChannelRef {
  id: string;
  name: string;
}

export interface Channel extends ChannelRef {
  subscribed: boolean;
  groupIds: string[];
}

export interface Group {
  id: string;
  name: string;
}

export interface Library {
  groups: Group[];
  channels: Record<string, Channel>;
}

export const UNGROUPED = "ungrouped";
const MAX_GROUP_NAME = 50;
const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

export const emptyLibrary: Library = { groups: [], channels: {} };

const mapChannels = (library: Library, change: (channel: Channel) => Channel): Library => ({
  ...library,
  channels: Object.fromEntries(Object.entries(library.channels).map(([id, channel]) => [id, change(channel)])),
});

export function groupNameProblem(library: Library, name: string, renamingId?: string): string | null {
  const wanted = name.trim().toLowerCase();
  if (!VISIBLE.test(name)) return "Enter a name";
  if (name.trim().length > MAX_GROUP_NAME) return `Use ${MAX_GROUP_NAME} characters or fewer`;
  const taken = library.groups.some((group) => group.id !== renamingId && group.name.toLowerCase() === wanted);
  return taken || wanted === UNGROUPED ? "That name is already used" : null;
}

export const createGroup = (library: Library, group: Group): Library => ({
  ...library,
  groups: [...library.groups, { ...group, name: group.name.trim() }],
});

export const renameGroup = (library: Library, groupId: string, name: string): Library => ({
  ...library,
  groups: library.groups.map((group) => (group.id === groupId ? { ...group, name: name.trim() } : group)),
});

export const deleteGroup = (library: Library, groupId: string): Library => ({
  ...mapChannels(library, (channel) => ({
    ...channel,
    groupIds: channel.groupIds.filter((id) => id !== groupId),
  })),
  groups: library.groups.filter((group) => group.id !== groupId),
});

export function setMembership(library: Library, ref: ChannelRef, groupId: string, member: boolean): Library {
  const channel = library.channels[ref.id] ?? { ...ref, subscribed: false, groupIds: [] };
  const others = channel.groupIds.filter((id) => id !== groupId);
  const updated = { ...channel, name: ref.name, groupIds: member ? [...others, groupId] : others };
  return { ...library, channels: { ...library.channels, [ref.id]: updated } };
}

export function removeChannels(library: Library, channelIds: string[]): Library {
  const removed = new Set(channelIds);
  return {
    ...library,
    channels: Object.fromEntries(Object.entries(library.channels).filter(([id]) => !removed.has(id))),
  };
}

export function importSubscriptions(library: Library, subscriptions: ChannelRef[]): Library {
  const channels = { ...library.channels };
  for (const { id, name } of subscriptions) {
    channels[id] = { id, name, subscribed: true, groupIds: channels[id]?.groupIds ?? [] };
  }
  return { ...library, channels };
}

export function unsubscribedSince(library: Library, subscriptions: ChannelRef[]): Channel[] {
  const current = new Set(subscriptions.map((channel) => channel.id));
  return byName(Object.values(library.channels).filter((channel) => channel.subscribed && !current.has(channel.id)));
}

export function keepUnsubscribed(library: Library, channelIds: string[]): Library {
  const kept = new Set(channelIds);
  return mapChannels(library, (channel) => (kept.has(channel.id) ? { ...channel, subscribed: false } : channel));
}

export const groupsOf = (library: Library, channelId: string): Group[] => {
  const groupIds = library.channels[channelId]?.groupIds ?? [];
  return library.groups.filter((group) => groupIds.includes(group.id));
};

export function channelsIn(library: Library, view: string): Channel[] {
  const known = new Set(library.groups.map((group) => group.id));
  return byName(
    Object.values(library.channels).filter((channel) =>
      view === UNGROUPED ? !channel.groupIds.some((id) => known.has(id)) : channel.groupIds.includes(view),
    ),
  );
}

const byName = (channels: Channel[]): Channel[] =>
  channels.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
