import { useState } from "preact/hooks";
import { type Library, createGroup, groupsOf, setMembership } from "../library";
import { changeLibrary, newGroupId, rememberAvatars, useYouSubs } from "../state";
import type { PageChannel } from "../youtube-data";
import { ChannelAvatar } from "./channel-avatar";
import { focusFirst } from "./focus";
import { GroupIcon } from "./group-icon";
import { GroupNameForm } from "./group-name-form";
import { CheckIcon, FolderIcon, PlusIcon } from "./icons";
import { Popover } from "./popover";

function GroupPicker({ channel }: { channel: PageChannel }) {
  const { library } = useYouSubs();
  const [naming, setNaming] = useState(library.groups.length === 0);
  const memberOf = groupsOf(library, channel.id).map((group) => group.id);

  const createAndAdd = async (name: string) => {
    const id = newGroupId();
    const saved = await changeLibrary((library) =>
      setMembership(createGroup(library, { id, name }), channel, id, true),
    );
    if (saved) await rememberAvatars([channel]);
    return saved;
  };

  return (
    <div class="picker">
      <p class="picker-title">Add {channel.name} to</p>
      {library.groups.length > 0 && (
        <ul class="picker-groups">
          {library.groups.map((group) => (
            <li key={group.id}>
              <label class="picker-group">
                <input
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
              </label>
            </li>
          ))}
        </ul>
      )}
      {naming ? (
        <GroupNameForm action="Create" onSave={createAndAdd} onDone={() => setNaming(false)} />
      ) : (
        <button ref={focusFirst} type="button" class="picker-new" onClick={() => setNaming(true)}>
          <PlusIcon /> New group
        </button>
      )}
    </div>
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

interface AddToGroupButtonProps {
  channels: PageChannel[];
  look: "page" | "small" | "on-video";
}

export function AddToGroupButton({ channels, look }: AddToGroupButtonProps) {
  const { library } = useYouSubs();
  const grouped = groupedText(library, channels);
  const names = channels.map((channel) => channel.name).join(", ");
  return (
    <Popover
      label={grouped ? `${grouped}. Change groups for ${names}` : `Add ${names} to a group`}
      class={`pill ${look}`}
      button={
        <>
          {grouped ? <CheckIcon /> : <FolderIcon />}
          <span class="pill-text">{grouped ?? "Add to group"}</span>
        </>
      }
    >
      {() => (channels.length > 1 ? <CreatorPicker channels={channels} /> : <GroupPicker channel={channels[0]!} />)}
    </Popover>
  );
}
