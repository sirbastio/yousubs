export interface ChannelRef {
  id: string;
  name: string;
}

export interface Channel extends ChannelRef {
  subscribedBy: string[];
  groupIds: string[];
  hidden: boolean;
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
  const channel = library.channels[ref.id] ?? { ...ref, subscribedBy: [], groupIds: [], hidden: false };
  const others = channel.groupIds.filter((id) => id !== groupId);
  const updated = { ...channel, name: ref.name, groupIds: member ? [...others, groupId] : others, hidden: false };
  return { ...library, channels: { ...library.channels, [ref.id]: updated } };
}

const dropForgotten = (library: Library): Library => ({
  ...library,
  channels: Object.fromEntries(
    Object.entries(library.channels).filter(([, channel]) => !channel.hidden || channel.subscribedBy.length > 0),
  ),
});

export function removeChannels(library: Library, channelIds: string[]): Library {
  const removed = new Set(channelIds);
  return dropForgotten(
    mapChannels(library, (channel) =>
      removed.has(channel.id) ? { ...channel, groupIds: [], hidden: true } : channel,
    ),
  );
}

const without = (accounts: string[], account: string): string[] => accounts.filter((known) => known !== account);

export function importSubscriptions(
  library: Library,
  account: string,
  subscriptions: ChannelRef[],
  complete: boolean,
): Library {
  const listed = new Set(subscriptions.map((channel) => channel.id));
  const channels: Record<string, Channel> = {};
  for (const channel of Object.values(library.channels)) {
    const unsubscribed = complete && !listed.has(channel.id) && channel.subscribedBy.includes(account);
    const subscribedBy = unsubscribed ? without(channel.subscribedBy, account) : channel.subscribedBy;
    if (!unsubscribed || subscribedBy.length > 0) channels[channel.id] = { ...channel, subscribedBy };
    else if (channel.groupIds.length > 0) channels[channel.id] = channel;
  }
  for (const { id, name } of subscriptions) {
    const known = channels[id] ?? { id, name, subscribedBy: [], groupIds: [], hidden: false };
    const subscribedBy = [...without(known.subscribedBy, account), account];
    channels[id] = { ...known, name, subscribedBy };
  }
  return { ...library, channels };
}

export function unsubscribedSince(library: Library, account: string, subscriptions: ChannelRef[]): Channel[] {
  const listed = new Set(subscriptions.map((channel) => channel.id));
  return stillUnsubscribed(library, account, Object.keys(library.channels).filter((id) => !listed.has(id)));
}

export function stillUnsubscribed(library: Library, account: string, channelIds: string[]): Channel[] {
  const asked = new Set(channelIds);
  return byName(
    Object.values(library.channels).filter(
      ({ id, subscribedBy, hidden }) =>
        asked.has(id) && !hidden && subscribedBy.length === 1 && subscribedBy[0] === account,
    ),
  );
}

export function keepUnsubscribed(library: Library, account: string, channelIds: string[]): Library {
  const kept = new Set(channelIds);
  return mapChannels(library, (channel) =>
    kept.has(channel.id) ? { ...channel, subscribedBy: without(channel.subscribedBy, account) } : channel,
  );
}

export const groupsOf = (library: Library, channelId: string): Group[] => {
  const groupIds = library.channels[channelId]?.groupIds ?? [];
  return library.groups.filter((group) => groupIds.includes(group.id));
};

export function channelsIn(library: Library, view: string): Channel[] {
  const known = new Set(library.groups.map((group) => group.id));
  const shown = Object.values(library.channels).filter((channel) => !channel.hidden);
  return byName(
    shown.filter((channel) =>
      view === UNGROUPED ? !channel.groupIds.some((id) => known.has(id)) : channel.groupIds.includes(view),
    ),
  );
}

const byName = (channels: Channel[]): Channel[] =>
  channels.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: "base" }));
