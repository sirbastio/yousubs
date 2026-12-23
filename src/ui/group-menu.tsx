import { useState } from "preact/hooks";
import { type Group, UNGROUPED, deleteGroup, renameGroup, setGroupIcon } from "../library";
import { changeLibrary } from "../state";
import { focusFirst } from "./focus";
import { GroupNameForm } from "./group-name-form";
import { IconPicker } from "./icon-picker";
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
      <button type="button" onClick={() => setStep("delete")}>
        Delete
      </button>
    </div>
  );
}
