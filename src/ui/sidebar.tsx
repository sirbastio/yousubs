import { useState } from "preact/hooks";
import { type Group, UNGROUPED, channelsIn, createGroup, deleteGroup, renameGroup } from "../library";
import { changeLibrary, newGroupId, useYouSubs } from "../state";
import { GroupNameForm } from "./group-name-form";
import { FolderIcon, ImportIcon, MoreIcon, PlusIcon } from "./icons";
import { Link, openDestination } from "./link";
import { Popover } from "./popover";

function GroupMenu({ group, open, close }: { group: Group; open: boolean; close: () => void }) {
  const [step, setStep] = useState<"menu" | "rename" | "delete">("menu");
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
  if (step === "delete") {
    return (
      <div class="confirm">
        <p>Delete “{group.name}”? Its channels stay in YouSubs.</p>
        <div class="form-actions">
          <button type="button" class="text-button" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            class="text-button strong"
            onClick={async () => {
              const deleted = await changeLibrary((library) => deleteGroup(library, group.id));
              if (deleted && open) openDestination({ kind: "group", view: UNGROUPED });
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
      <button type="button" onClick={() => setStep("rename")}>
        Rename
      </button>
      <button type="button" onClick={() => setStep("delete")}>
        Delete
      </button>
    </div>
  );
}

export function Sidebar({ openView }: { openView: string | null }) {
  const { library } = useYouSubs();
  const [naming, setNaming] = useState(false);
  const row = (view: string, name: string) => (
    <Link to={{ kind: "group", view }} class="side-link" current={openView === view}>
      <FolderIcon />
      <span class="side-name" title={name}>
        {name}
      </span>
      <span class="side-count">{channelsIn(library, view).length}</span>
    </Link>
  );
  return (
    <nav class="sidebar" aria-label="YouSubs">
      <h3>YouSubs</h3>
      <ul>
        {library.groups.map((group) => (
          <li key={group.id} class="side-row">
            {row(group.id, group.name)}
            <Popover label={`Options for ${group.name}`} class="side-more" button={<MoreIcon />}>
              {(close) => <GroupMenu group={group} open={openView === group.id} close={close} />}
            </Popover>
          </li>
        ))}
        <li class="side-row">{row(UNGROUPED, "Ungrouped")}</li>
      </ul>
      {naming ? (
        <GroupNameForm
          action="Create"
          onSave={(name) => changeLibrary((library) => createGroup(library, { id: newGroupId(), name }))}
          onDone={() => setNaming(false)}
        />
      ) : (
        <button type="button" class="side-link" onClick={() => setNaming(true)}>
          <PlusIcon /> <span class="side-name">New group</span>
        </button>
      )}
      <Link to={{ kind: "import" }} class="side-link">
        <ImportIcon /> <span class="side-name">Import subscriptions</span>
      </Link>
    </nav>
  );
}
