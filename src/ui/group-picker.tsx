import { useRef, useState } from "preact/hooks";
import { type ChannelRef, type Group, type Library, addToGroup, createGroup, groupsOf, setMembership } from "../library";
import { changeLibrary, newGroupId, rememberAvatars, useYouSubs } from "../state";
import type { Topic } from "../topic-words";
import { groupOn, groupsOn, isRelated } from "../topics";
import { nameOrCount } from "../wording";
import type { PageChannel } from "../youtube-data";
import { ChannelAvatar } from "./channel-avatar";
import { focusFirst } from "./focus";
import { GroupIcon } from "./group-icon";
import { GroupNameForm } from "./group-name-form";
import { CheckIcon, DownIcon, FolderIcon, PlusIcon } from "./icons";
import { useLikelyTopics } from "./likely-topics";
import { PILL, PILL_SMALL, PILL_SMALL_FILLED } from "./looks";
import { Popover } from "./popover";

const MOST_SUGGESTED = 4;

// Unlike focusFirst this scrolls, because a new group goes to the end of a list that may be long.
const focusMade = (element: HTMLElement | null): void => element?.focus();

function GroupPicker({ channel }: { channel: PageChannel }) {
  const { library } = useYouSubs();
  const [naming, setNaming] = useState<boolean>();
  const [made, setMade] = useState<string>();
  const adding = useRef(false);
  const memberOf = groupsOf(library, channel.id).map((group) => group.id);
  const fitting = useLikelyTopics(library, channel);
  const [madeFor, setMadeFor] = useState<Record<string, string>>({});
  // Another group made here joins the list where new ones go, unmarked.
  const [before] = useState(library.groups);
  if (fitting === undefined) return null;
  // Likeliest first: the groups on a topic, or a new one for it.
  const offered: Topic[] = [];
  const suggested = new Set(
    fitting.topics.flatMap((topic): (Group | Topic)[] => {
      const madeForIt = library.groups.filter(({ id }) => id === madeFor[topic.name]);
      const groups = madeForIt.length > 0 ? madeForIt : groupsOn(before, topic, fitting.learned);
      if (groups.length > 0) {
        offered.push(topic);
        return library.groups.filter(({ id }) => groups.some((group) => group.id === id));
      }
      const isExtra = offered.length >= MOST_SUGGESTED || offered.some((other) => isRelated(topic, other));
      if (isExtra || groupOn(library.groups, topic)) return [];
      offered.push(topic);
      return [topic];
    }),
  );
  const firstOffer = [...suggested].find((one) => !("id" in one));
  const isNaming = naming ?? (library.groups.length === 0 && !firstOffer);

  const createAndAdd = async (name: string, topic?: Topic) => {
    const id = newGroupId();
    const icon = topic?.icon;
    setMade(id);
    if (topic) setMadeFor((madeFor) => ({ ...madeFor, [topic.name]: id }));
    const saved = await changeLibrary((library) =>
      setMembership(createGroup(library, { id, name, ...(icon && { icon }) }), channel, id, true),
    );
    if (!saved) setMade(undefined);
    if (saved) await rememberAvatars([channel]);
    return saved;
  };

  return (
    <div class="picker">
      <p class="picker-title">Add {channel.name} to</p>
      {(library.groups.length > 0 || firstOffer) && (
        <ul class="picker-groups">
          {[...suggested, ...library.groups.filter((group) => !suggested.has(group))].map((group) =>
            "id" in group ? (
              <li key={group.id}>
                <label class="picker-group">
                  <input
                    ref={group.id === made ? focusMade : undefined}
                    type="checkbox"
                    checked={memberOf.includes(group.id)}
                    onChange={async (event) => {
                      const box = event.currentTarget;
                      const member = box.checked;
                      const saved = await changeLibrary((library) => setMembership(library, channel, group.id, member));
                      if (saved) await rememberAvatars([channel]);
                      else box.checked = !member;
                    }}
                  />
                  <GroupIcon icon={group.icon} />
                  <span>{group.name}</span>
                  {suggested.has(group) && <span class="suggested-mark quiet">Suggested</span>}
                </label>
              </li>
            ) : (
              <li key={group.name}>
                <button
                  ref={group === firstOffer && !made ? focusFirst : undefined}
                  type="button"
                  class="picker-new picker-suggested"
                  aria-label={`Create ${group.name}, suggested`}
                  onClick={async () => {
                    if (adding.current) return;
                    adding.current = true;
                    await createAndAdd(group.name, group);
                    adding.current = false;
                  }}
                >
                  <PlusIcon />
                  <GroupIcon icon={group.icon} />
                  <span>{group.name}</span>
                  <span class="suggested-mark quiet">Suggested</span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}
      {isNaming ? (
        <GroupNameForm action="Create" onSave={(name) => createAndAdd(name)} onDone={() => setNaming(false)} />
      ) : (
        <button
          ref={firstOffer || made ? undefined : focusFirst}
          type="button"
          class="picker-new"
          onClick={() => setNaming(true)}
        >
          <PlusIcon /> New group
        </button>
      )}
    </div>
  );
}

function SharedGroupPicker({ channels, onAdded }: { channels: ChannelRef[]; onAdded: () => void }) {
  const { library } = useYouSubs();
  const [naming, setNaming] = useState(library.groups.length === 0);
  const add = async (change: (library: Library) => Library) => {
    const saved = await changeLibrary(change);
    if (saved) onAdded();
    return saved;
  };
  const createAndAdd = (name: string) => {
    const id = newGroupId();
    return add((library) => addToGroup(createGroup(library, { id, name }), channels, id));
  };
  return (
    <div class="picker">
      <p class="picker-title">Add {nameOrCount(channels)} to</p>
      <ul class="picker-groups">
        {library.groups.map((group, index) => (
          <li key={group.id}>
            <button
              ref={index === 0 ? focusFirst : undefined}
              type="button"
              class="picker-new"
              onClick={() => add((library) => addToGroup(library, channels, group.id))}
            >
              <GroupIcon icon={group.icon} />
              <span class="creator-name">{group.name}</span>
            </button>
          </li>
        ))}
      </ul>
      {naming ? (
        <GroupNameForm action="Create" onSave={createAndAdd} onDone={() => setNaming(false)} />
      ) : (
        <button type="button" class="picker-new" onClick={() => setNaming(true)}>
          <PlusIcon /> New group
        </button>
      )}
    </div>
  );
}

export function AddSelectedButton({ channels, onAdded }: { channels: ChannelRef[]; onAdded: () => void }) {
  return (
    <Popover
      label="Add selected channels to a group"
      class={`${PILL_SMALL_FILLED} push-right`}
      button={
        <>
          <FolderIcon />
          <span class="pill-text">Group</span>
          <DownIcon />
        </>
      }
    >
      {() => <SharedGroupPicker channels={channels} onAdded={onAdded} />}
    </Popover>
  );
}

function CreatorPicker({ channels }: { channels: PageChannel[] }) {
  const { library } = useYouSubs();
  const [chosen, setChosen] = useState<PageChannel | null>(null);
  if (chosen) return <GroupPicker channel={chosen} />;
  return (
    <div class="picker">
      <p class="picker-title">Which channel?</p>
      {channels.map((channel, index) => (
        <button
          key={channel.id}
          ref={index === 0 ? focusFirst : undefined}
          type="button"
          class="picker-new"
          onClick={() => setChosen(channel)}
        >
          <ChannelAvatar channel={channel} />
          <span class="creator-name">{channel.name}</span>
          {groupsOf(library, channel.id).length > 0 && <CheckIcon />}
        </button>
      ))}
    </div>
  );
}

function groupedText(library: Library, channels: PageChannel[]): string | null {
  const grouped = channels.filter((channel) => groupsOf(library, channel.id).length > 0);
  if (grouped.length === 0) return null;
  if (channels.length > 1) return `${grouped.length} of ${channels.length} grouped`;
  const groups = groupsOf(library, grouped[0]!.id);
  return groups.length === 1 ? groups[0]!.name : `${groups.length} groups`;
}

const looks = { page: PILL, small: PILL_SMALL, "on-video": "pill on-video" };

interface AddToGroupButtonProps {
  channels: PageChannel[];
  look: keyof typeof looks;
}

export function AddToGroupButton({ channels, look }: AddToGroupButtonProps) {
  const { library } = useYouSubs();
  const grouped = groupedText(library, channels);
  const names = channels.map((channel) => channel.name).join(", ");
  return (
    <Popover
      label={grouped ? `${grouped}. Change groups for ${names}` : `Add ${names} to a group`}
      class={looks[look]}
      button={
        <>
          {grouped ? look !== "small" && <CheckIcon /> : <FolderIcon />}
          <span class="pill-text">{grouped ?? "Group"}</span>
          <DownIcon />
        </>
      }
    >
      {() => (channels.length > 1 ? <CreatorPicker channels={channels} /> : <GroupPicker channel={channels[0]!} />)}
    </Popover>
  );
}
