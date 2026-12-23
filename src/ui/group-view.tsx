import { useState } from "preact/hooks";
import { UNGROUPED, channelsIn } from "../library";
import { refreshNow } from "../refresh";
import { useYouSubs } from "../state";
import { Channels } from "./channels";
import { Videos } from "./videos";

type Tab = "videos" | "channels";

export function GroupView({ view }: { view: string }) {
  const { library, refreshing } = useYouSubs();
  const [tab, setTab] = useState<Tab>(view === UNGROUPED ? "channels" : "videos");
  const [showShorts, setShowShorts] = useState(false);
  const name = view === UNGROUPED ? "Ungrouped" : library.groups.find((group) => group.id === view)?.name;
  if (!name) return <p class="empty">This group doesn't exist any more.</p>;

  const channels = channelsIn(library, view);
  const tabButton = (value: Tab, text: string) => (
    <button type="button" role="tab" aria-selected={tab === value} class="tab" onClick={() => setTab(value)}>
      {text}
    </button>
  );
  return (
    <section class="group-view" aria-label={name}>
      <header>
        <h1>{name}</h1>
        <span class="quiet">{channels.length === 1 ? "1 channel" : `${channels.length} channels`}</span>
        {view === UNGROUPED && (
          <button
            type="button"
            class="pill push-right"
            aria-disabled={refreshing}
            onClick={() => !refreshing && refreshNow()}
          >
            {refreshing ? "Refreshing…" : "Refresh now"}
          </button>
        )}
      </header>
      <div class="view-bar">
        <div role="tablist" aria-label={`${name} contents`}>
          {tabButton("videos", "Videos")}
          {tabButton("channels", "Channels")}
        </div>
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
          <Videos channels={channels} showShorts={showShorts} />
        ) : (
          <Channels channels={channels} view={view} />
        )}
      </div>
    </section>
  );
}
