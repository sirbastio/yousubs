import { useState } from "preact/hooks";
import { type Group, UNGROUPED, deleteGroup, renameGroup, setGroupIcon } from "../library";
import { changeLibrary } from "../state";
import { CopyLinkButton } from "./copy-link-button";
import { focusFirst } from "./focus";
import { GroupIcon, groupIcons } from "./group-icon";
import { GroupNameForm } from "./group-name-form";
import { openDestination } from "./link";

interface GroupMenuProps {
  group: Group;
  open: boolean;
  close: () => void;
  onDeleted?: () => void;
}

export function GroupMenu({ group, open, close, onDeleted }: GroupMenuProps) {
  const [step, setStep] = useState<"menu" | "rename" | "icon" | "delete">("menu");
  if (step === "rename") {
    return (
      <GroupNameForm
        action="Rename"
        initial={group.name}
        renamingId={group.id}
        onSave={(name) => changeLibrary((library) => renameGroup(library, group.id, name))}
        onDone={close}
      />
    );
  }
  if (step === "icon") {
    const chosen = groupIcons.some(({ icon }) => icon === group.icon) ? group.icon : undefined;
    return (
      <div class="icon-choices" role="group" aria-label="Icon">
        {groupIcons.map(({ icon, label }) => (
          <button
            key={label}
            ref={icon === chosen ? focusFirst : undefined}
            type="button"
            aria-label={label}
            aria-pressed={icon === chosen}
            title={label}
            onClick={async () => {
              if (await changeLibrary((library) => setGroupIcon(library, group.id, icon))) close();
            }}
          >
            <GroupIcon icon={icon} />
          </button>
        ))}
      </div>
    );
  }
  if (step === "delete") {
    return (
      <div class="confirm">
        <p>Delete “{group.name}”? Channels you subscribe to go back to Ungrouped.</p>
        <div class="form-actions">
          <button ref={focusFirst} type="button" class="text-button" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            class="text-button strong"
            onClick={async () => {
              const deleted = await changeLibrary((library) => deleteGroup(library, group.id));
              if (!deleted) return;
              onDeleted?.();
              if (open) openDestination({ kind: "group", view: UNGROUPED });
            }}
          >
            Delete
          </button>
        </div>
      </div>
    );
  }
  return (
    <div class="menu">
      <button ref={focusFirst} type="button" onClick={() => setStep("rename")}>
        Rename
      </button>
      <button type="button" onClick={() => setStep("icon")}>
        Change icon
      </button>
      <CopyLinkButton group={group} />
      <button type="button" onClick={() => setStep("delete")}>
        Delete
      </button>
    </div>
  );
}
