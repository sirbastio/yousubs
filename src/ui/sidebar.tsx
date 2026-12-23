import { useRef, useState } from "preact/hooks";
import { type Group, UNGROUPED, channelsIn, createGroup, deleteGroup, renameGroup, stillUnsubscribed } from "../library";
import { refreshNow } from "../refresh";
import { changeLibrary, newGroupId, useYouSubs } from "../state";
import { focusFirst } from "./focus";
import { GroupNameForm } from "./group-name-form";
import { FolderIcon, InfoIcon, MoreIcon, PlusIcon, RefreshIcon } from "./icons";
import { Link, openDestination } from "./link";
import { Popover } from "./popover";
import { Unsubscribed } from "./unsubscribed";

interface GroupMenuProps {
  group: Group;
  open: boolean;
  close: () => void;
  onDeleted: () => void;
}

function GroupMenu({ group, open, close, onDeleted }: GroupMenuProps) {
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
          <button ref={focusFirst} type="button" class="text-button" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            class="text-button strong"
            onClick={async () => {
              const deleted = await changeLibrary((library) => deleteGroup(library, group.id));
              if (!deleted) return;
              onDeleted();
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
      <button type="button" onClick={() => setStep("delete")}>
        Delete
      </button>
    </div>
  );
}

export function Sidebar({ openView }: { openView: string | null }) {
  const { library, account, refreshing, refreshes } = useYouSubs();
  const gone = account ? stillUnsubscribed(library, account, refreshes[account]?.gone ?? []) : [];
  const [naming, setNaming] = useState(false);
  const newGroup = useRef<HTMLButtonElement>(null);
  const finishNaming = () => {
    setNaming(false);
    requestAnimationFrame(() => newGroup.current?.focus());
  };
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
              {(close) => (
                <GroupMenu
                  group={group}
                  open={openView === group.id}
                  close={close}
                  onDeleted={() => newGroup.current?.focus()}
                />
              )}
            </Popover>
          </li>
        ))}
        <li class="side-row">{row(UNGROUPED, "Ungrouped")}</li>
      </ul>
      {naming ? (
        <GroupNameForm
          action="Create"
          onSave={(name) => changeLibrary((library) => createGroup(library, { id: newGroupId(), name }))}
          onDone={finishNaming}
        />
      ) : (
        <button ref={newGroup} type="button" class="side-link" onClick={() => setNaming(true)}>
          <PlusIcon /> <span class="side-name">New group</span>
        </button>
      )}
      {account && gone.length > 0 && (
        <Popover
          label={`${gone.length} unsubscribed`}
          class="side-link"
          button={
            <>
              <InfoIcon /> <span class="side-name">{gone.length} unsubscribed</span>
            </>
          }
        >
          {() => <Unsubscribed account={account} gone={gone} onDone={() => newGroup.current?.focus()} />}
        </Popover>
      )}
      <button type="button" class="side-link" aria-disabled={refreshing} onClick={() => !refreshing && refreshNow()}>
        <RefreshIcon /> <span class="side-name">{refreshing ? "Refreshing…" : "Refresh now"}</span>
      </button>
    </nav>
  );
}
