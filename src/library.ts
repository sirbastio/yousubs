export interface ChannelRef {
  id: string;
  name: string;
}

export interface Channel extends ChannelRef {
  subscribedBy: string[];
  groupIds: string[];
}

export interface Group {
  id: string;
  name: string;
  icon?: string;
}

export interface Library {
  groups: Group[];
  channels: Record<string, Channel>;
}

export const UNGROUPED = "ungrouped";
export const MAX_GROUP_NAME = 50;
export const VISIBLE = /[\p{L}\p{N}\p{P}\p{S}]/u;

export const emptyLibrary: Library = { groups: [], channels: {} };

const without = (list: string[], unwanted: string): string[] => list.filter((item) => item !== unwanted);

const mapChannels = (library: Library, change: (channel: Channel) => Channel): Library => ({
  ...library,
  channels: Object.fromEntries(Object.entries(library.channels).map(([id, channel]) => [id, change(channel)])),
});

function isTaken(library: Library, name: string, renamingId?: string): boolean {
  const wanted = name.trim().toLowerCase();
  return (
    wanted === UNGROUPED ||
    library.groups.some((group) => group.id !== renamingId && group.name.toLowerCase() === wanted)
  );
}

export function groupNameProblem(library: Library, name: string, renamingId?: string): string | null {
  if (!VISIBLE.test(name)) return "Enter a name";
  if (name.trim().length > MAX_GROUP_NAME) return `Use ${MAX_GROUP_NAME} characters or fewer`;
  return isTaken(library, name, renamingId) ? "That name is already used" : null;
}

export function freeGroupName(library: Library, wanted: string): string {
  let name = wanted;
  for (let number = 2; isTaken(library, name); number++) {
    const ending = ` ${number}`;
    name = wanted.slice(0, MAX_GROUP_NAME - ending.length).replace(/[\s\p{Cs}]+$/u, "") + ending;
  }
  return name;
}

export const createGroup = (library: Library, group: Group): Library => ({
  ...library,
  groups: [...library.groups, { ...group, name: group.name.trim() }],
});

export const renameGroup = (library: Library, groupId: string, name: string): Library => ({
  ...library,
  groups: library.groups.map((group) => (group.id === groupId ? { ...group, name: name.trim() } : group)),
});

export const setGroupIcon = (library: Library, groupId: string, icon?: string): Library => ({
  ...library,
  groups: library.groups.map((group) => {
    if (group.id !== groupId) return group;
    const { id, name } = group;
    return icon ? { id, name, icon } : { id, name };
  }),
});

export function moveGroup(library: Library, groupId: string, following: string[]): Library {
  const moved = library.groups.find(({ id }) => id === groupId);
  if (!moved) return library;
  const groups = library.groups.filter((group) => group !== moved);
  const next = following.map((id) => groups.findIndex((group) => group.id === id)).find((index) => index !== -1);
  groups.splice(next ?? groups.length, 0, moved);
  return { ...library, groups };
}

export function shiftGroup(library: Library, groupId: string, by: 1 | -1): Library {
  const from = library.groups.findIndex(({ id }) => id === groupId);
  const others = library.groups.filter(({ id }) => id !== groupId).map(({ id }) => id);
  return moveGroup(library, groupId, others.slice(Math.max(0, from + by)));
}

const dropUnused = (library: Library): Library => ({
  ...library,
  channels: Object.fromEntries(
    Object.entries(library.channels).filter(
      ([, { subscribedBy, groupIds }]) => subscribedBy.length > 0 || groupIds.length > 0,
    ),
  ),
});

export const deleteGroup = (library: Library, groupId: string): Library =>
  dropUnused({
    ...mapChannels(library, (channel) => ({
      ...channel,
      groupIds: without(channel.groupIds, groupId),
    })),
    groups: library.groups.filter((group) => group.id !== groupId),
  });

export function setMembership(library: Library, ref: ChannelRef, groupId: string, member: boolean): Library {
  const channel = library.channels[ref.id] ?? { ...ref, subscribedBy: [], groupIds: [] };
  const others = without(channel.groupIds, groupId);
  const updated = { ...channel, name: ref.name, groupIds: member ? [...others, groupId] : others };
  return dropUnused({ ...library, channels: { ...library.channels, [ref.id]: updated } });
}

export function addToGroup(library: Library, refs: ChannelRef[], groupId: string): Library {
  const channels = { ...library.channels };
  for (const { id, name } of refs) {
    const known = channels[id] ?? { id, name, subscribedBy: [], groupIds: [] };
    channels[id] = { ...known, name, groupIds: [...without(known.groupIds, groupId), groupId] };
  }
  return { ...library, channels };
}

export function addSharedGroup(library: Library, group: Group, channels: ChannelRef[]): Library {
  const named = { ...group, name: freeGroupName(library, group.name) };
  const refs = channels.map(({ id, name }) => ({ id, name: library.channels[id]?.name ?? name }));
  return addToGroup(createGroup(library, named), refs, group.id);
}

export function removeChannels(library: Library, channelIds: string[]): Library {
  const removed = new Set(channelIds);
  const kept = Object.entries(library.channels).filter(([id]) => !removed.has(id));
  return { ...library, channels: Object.fromEntries(kept) };
}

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
    const known = channels[id] ?? { id, name, subscribedBy: [], groupIds: [] };
    const subscribedBy = [...without(known.subscribedBy, account), account];
    channels[id] = { ...known, name, subscribedBy };
  }
  return dropUnused({ ...library, channels });
}

export function unsubscribedSince(library: Library, account: string, subscriptions: ChannelRef[]): Channel[] {
  const listed = new Set(subscriptions.map((channel) => channel.id));
  return stillUnsubscribed(library, account, Object.keys(library.channels).filter((id) => !listed.has(id)));
}

export function stillUnsubscribed(library: Library, account: string, channelIds: string[]): Channel[] {
  const asked = new Set(channelIds);
  return byName(
    Object.values(library.channels).filter(
      ({ id, subscribedBy }) => asked.has(id) && subscribedBy.length === 1 && subscribedBy[0] === account,
    ),
  );
}

export function endSubscriptions(library: Library, account: string, channelIds: string[]): Library {
  const ended = new Set(channelIds);
  return dropUnused(
    mapChannels(library, (channel) =>
      ended.has(channel.id) ? { ...channel, subscribedBy: without(channel.subscribedBy, account) } : channel,
    ),
  );
}

export const groupsOf = (library: Library, channelId: string): Group[] => {
  const groupIds = library.channels[channelId]?.groupIds ?? [];
  return library.groups.filter((group) => groupIds.includes(group.id));
};

// A channel whose groups are being chosen stays in Ungrouped until that is done.
export function channelsIn(library: Library, view: string, choosingFor?: string): Channel[] {
  const known = new Set(library.groups.map((group) => group.id));
  return byName(
    Object.values(library.channels).filter(({ id, groupIds }) =>
      view === UNGROUPED ? id === choosingFor || !groupIds.some((id) => known.has(id)) : groupIds.includes(view),
    ),
  );
}

// Much faster than localeCompare, which looks the language's rules up again for every pair of names.
const alphabet = new Intl.Collator(undefined, { sensitivity: "base" });
const byName = (channels: Channel[]): Channel[] => channels.sort((a, b) => alphabet.compare(a.name, b.name));
