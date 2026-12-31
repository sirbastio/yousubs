import { useState } from "preact/hooks";
import { type Group, UNGROUPED, deleteGroup, renameGroup, setGroupIcon, shiftGroup } from "../library";
import { changeLibrary } from "../state";
import { CopyLinkButton } from "./copy-link-button";
import { focusFirst } from "./focus";
import { GroupNameForm } from "./group-name-form";
import { IconPicker } from "./icon-picker";
import { openDestination } from "./link";
import { DIALOG_BUTTON, DIALOG_BUTTON_STRONG } from "./looks";

interface GroupMenuProps {
  group: Group;
  open: boolean;
  canMove?: { up: boolean; down: boolean };
  close: () => void;
  onDeleted?: () => void;
}

export function GroupMenu({ group, open, canMove, close, onDeleted }: GroupMenuProps) {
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
    return (
      <IconPicker
        current={group.icon}
        onChoose={async (icon) => {
          if (await changeLibrary((library) => setGroupIcon(library, group.id, icon))) close();
        }}
      />
    );
  }
  if (step === "delete") {
    return (
      <div class="confirm">
        <p>Delete “{group.name}”? Channels you subscribe to go back to Ungrouped.</p>
        <div class="form-actions">
          <button ref={focusFirst} type="button" class={DIALOG_BUTTON} onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            class={DIALOG_BUTTON_STRONG}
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
  const mover = (label: string, by: 1 | -1) => (
    <button
      type="button"
      onClick={async ({ currentTarget: pressed, detail: mouseClicks }) => {
        if (!(await changeLibrary((library) => shiftGroup(library, group.id, by)))) return;
        requestAnimationFrame(() => {
          focusFirst(pressed);
          // The items shift, so a second mouse click could hit the wrong one.
          if (mouseClicks > 0 || !pressed.matches(":focus")) close();
        });
      }}
    >
      {label}
    </button>
  );
  return (
    <div class="menu">
      <button ref={focusFirst} type="button" onClick={() => setStep("rename")}>
        Rename
      </button>
      <button type="button" onClick={() => setStep("icon")}>
        Change icon
      </button>
      {canMove?.up && mover("Move up", -1)}
      {canMove?.down && mover("Move down", 1)}
      <CopyLinkButton group={group} />
      <button type="button" onClick={() => setStep("delete")}>
        Delete
      </button>
    </div>
  );
}
