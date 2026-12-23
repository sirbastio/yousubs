import { useState } from "preact/hooks";
import { UNGROUPED, channelsIn } from "../library";
import { markSeen, useYouSubs } from "../state";
import { Channels } from "./channels";
import { GroupMenu } from "./group-menu";
import { Popover } from "./popover";
import { SearchBox } from "./search-box";
import { Videos } from "./videos";

type Tab = "videos" | "channels";

export function GroupView({ view }: { view: string }) {
  const { library, account, refreshes } = useYouSubs();
  const refresh = account ? refreshes[account] : undefined;
  const [tab, setTab] = useState<Tab>(view === UNGROUPED ? "channels" : "videos");
  const [showShorts, setShowShorts] = useState(false);
  const [search, setSearch] = useState("");
  const group = library.groups.find(({ id }) => id === view);
  const name = view === UNGROUPED ? "Ungrouped" : group?.name;
  if (!name) return <p class="empty">This group doesn't exist any more.</p>;

  const channels = channelsIn(library, view);
  const tabButton = (value: Tab, text: string) => (
    <button type="button" role="tab" aria-selected={tab === value} class="chip" onClick={() => setTab(value)}>
      {text}
    </button>
  );
  return (
    <section class="group-view" aria-label={name}>
      <div class="group-page">
        <header>
          <h1>{name}</h1>
          <span class="quiet">{channels.length === 1 ? "1 channel" : `${channels.length} channels`}</span>
          {group && (
            <Popover label={`Edit ${group.name}`} class="pill push-right" button="Edit">
              {(close) => <GroupMenu group={group} open close={close} />}
            </Popover>
          )}
        </header>
        {view === UNGROUPED && refresh?.problem && (
          <p class="notice above" role="status">
            {refresh.problem}
          </p>
        )}
        {view === UNGROUPED && refresh?.partial && (
          <p class="notice above" role="status">
            Some of your subscriptions are missing. On YouTube's <a href="/feed/channels">All subscriptions page</a>, choose
            Most relevant.
          </p>
        )}
        <div class="view-bar">
          <div class="chips" role="tablist" aria-label={`${name} contents`}>
            {tabButton("videos", "Videos")}
            {tabButton("channels", "Channels")}
          </div>
          {channels.length > 0 && <SearchBox label={`Search ${tab}`} search={search} onSearch={setSearch} />}
          {tab === "videos" && (
            <label class="switch push-right">
              <span>Show Shorts</span>
              <input
                type="checkbox"
                role="switch"
                checked={showShorts}
                onChange={(event) => setShowShorts(event.currentTarget.checked)}
              />
            </label>
          )}
        </div>
        <div role="tabpanel">
          {tab === "videos" ? (
            <Videos
              channels={channels}
              showShorts={showShorts}
              search={search}
              onLoaded={(videos) => void markSeen(view, videos)}
            />
          ) : (
            <Channels channels={channels} view={view} search={search} />
          )}
        </div>
      </div>
    </section>
  );
}
