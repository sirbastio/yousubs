import { useState } from "preact/hooks";
import { createGroup, setMembership } from "../library";
import { changeLibrary, newGroupId, rememberAvatars, useYouSubs } from "../state";
import type { PageChannel } from "../youtube-data";
import { GroupNameForm } from "./group-name-form";
import { CheckIcon, FolderIcon, PlusIcon } from "./icons";
import { Popover } from "./popover";

function GroupPicker({ channel }: { channel: PageChannel }) {
  const { library } = useYouSubs();
  const [naming, setNaming] = useState(library.groups.length === 0);
  const memberOf = library.channels[channel.id]?.groupIds ?? [];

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
                <span>{group.name}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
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

export function AddToGroupButton({ channel, small }: { channel: PageChannel; small?: boolean }) {
  const { library } = useYouSubs();
  const memberOf = library.channels[channel.id]?.groupIds ?? [];
  const only = memberOf.length === 1 && library.groups.find((group) => group.id === memberOf[0]);
  const text = only ? only.name : memberOf.length > 1 ? `${memberOf.length} groups` : "Add to group";
  return (
    <Popover
      label={memberOf.length > 0 ? `${text}. Change groups for ${channel.name}` : `Add ${channel.name} to a group`}
      class={small ? "pill small" : "pill"}
      button={
        <>
          {memberOf.length > 0 ? <CheckIcon /> : <FolderIcon />}
          <span class="pill-text">{text}</span>
        </>
      }
    >
      {() => <GroupPicker channel={channel} />}
    </Popover>
  );
}
