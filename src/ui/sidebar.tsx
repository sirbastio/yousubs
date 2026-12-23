import { useRef, useState } from "preact/hooks";
import { hasNewVideos } from "../latest";
import { UNGROUPED, channelsIn, createGroup, stillUnsubscribed } from "../library";
import { changeLibrary, newGroupId, setGroupsOpen, useYouSubs } from "../state";
import { GroupIcon } from "./group-icon";
import { GroupMenu } from "./group-menu";
import { GroupNameForm } from "./group-name-form";
import { ChevronIcon, GroupsIcon, InfoIcon, MoreIcon, PlusIcon } from "./icons";
import { Link } from "./link";
import { Popover } from "./popover";
import { useReorder } from "./reorder";
import { Unsubscribed } from "./unsubscribed";

export function Sidebar({ openView }: { openView: string | null }) {
  const { library, account, refreshes, latest, groupsOpen } = useYouSubs();
  const gone = account ? stillUnsubscribed(library, account, refreshes[account]?.gone ?? []) : [];
  const { dragging, look, press } = useReorder();
  const [naming, setNaming] = useState(false);
  const newGroup = useRef<HTMLButtonElement>(null);
  const finishNaming = () => {
    setNaming(false);
    requestAnimationFrame(() => newGroup.current?.focus());
  };
  const row = (view: string, name: string, icon?: string) => (
    <Link to={{ kind: "group", view }} class="side-link" current={openView === view}>
      <GroupIcon icon={icon} />
      <span class="side-name" title={name}>
        {name}
      </span>
      {account && openView !== view && hasNewVideos(latest[account], library, view) ? (
        <span class="side-count side-new" role="img" aria-label="New videos" />
      ) : (
        <span class="side-count">{channelsIn(library, view).length}</span>
      )}
    </Link>
  );
  return (
    <nav class="sidebar" aria-label="YouSubs">
      <button
        type="button"
        class="side-link side-header"
        aria-expanded={groupsOpen}
        onClick={() => void setGroupsOpen(!groupsOpen)}
      >
        <GroupsIcon /> <span class="side-name">Groups</span> <ChevronIcon />
      </button>
      <div class={groupsOpen ? "side-fold open" : "side-fold"}>
        <ul class={dragging ? "side-items arranging" : "side-items"}>
          {library.groups.map((group, index) => (
            <li
              key={group.id}
              class={look(group.id, index)}
              onPointerDown={(event) => press(group.id, event.currentTarget, event)}
              onDragStart={(event) => event.preventDefault()}
            >
              {row(group.id, group.name, group.icon)}
              <Popover label={`Options for ${group.name}`} class="side-more" button={<MoreIcon />}>
                {(close) => (
                  <GroupMenu
                    group={group}
                    open={openView === group.id}
                    canMove={{ up: index > 0, down: index < library.groups.length - 1 }}
                    close={close}
                    onDeleted={() => newGroup.current?.focus()}
                  />
                )}
              </Popover>
            </li>
          ))}
          <li class="side-row">{row(UNGROUPED, "Ungrouped")}</li>
          {account && gone.length > 0 && (
            <li class="side-row">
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
            </li>
          )}
          <li class="side-row">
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
          </li>
        </ul>
      </div>
    </nav>
  );
}
