import { useEffect, useState } from "preact/hooks";
import { readHistoryWhileOpen } from "../history";
import { UNGROUPED, channelsIn } from "../library";
import { markSeen, setHideWatched, setShowLive, setShowShorts, useYouSubs } from "../state";
import { countOf } from "../wording";
import { Channels } from "./channels";
import { focusFirst } from "./focus";
import { GroupMenu } from "./group-menu";
import { OptionsIcon } from "./icons";
import { Popover } from "./popover";
import { SearchBox } from "./search-box";
import { Suggestions } from "./suggestions";
import { Videos } from "./videos";
import { Light } from "./light";
import { PILL, ROUND, chip } from "./looks";

type Tab = "videos" | "trending" | "channels";

interface SwitchProps {
  text: string;
  on: boolean;
  first?: boolean;
  onChange: (on: boolean) => void;
}

function Switch({ text, on, first, onChange }: SwitchProps) {
  return (
    <label class="switch">
      <span>{text}</span>
      <input
        ref={first ? focusFirst : undefined}
        type="checkbox"
        role="switch"
        checked={on}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
    </label>
  );
}

export function GroupView({ view }: { view: string }) {
  const { library, account, refreshes, showShorts, showLive, watched } = useYouSubs();
  const refresh = account ? refreshes[account] : undefined;
  const [tab, setTab] = useState<Tab>(view === UNGROUPED ? "channels" : "videos");
  const [search, setSearch] = useState("");
  const [choosingFor, setChoosingFor] = useState<string>();
  const [suggesting, setSuggesting] = useState<boolean>();
  const watchedHere = account ? watched[account] : undefined;
  const hideWatched = !watchedHere?.off;
  const channels = channelsIn(library, view, choosingFor);
  const hasVideosToHide = hideWatched && tab !== "channels" && channels.length > 0;
  useEffect(() => {
    if (account && hasVideosToHide) return readHistoryWhileOpen(account);
  }, [account, hasVideosToHide]);
  const group = library.groups.find(({ id }) => id === view);
  const name = view === UNGROUPED ? "Ungrouped" : group?.name;
  if (!name) return <p class="empty">This group doesn't exist any more.</p>;
  if (suggesting) return <Suggestions channels={channels} onDone={() => setSuggesting(false)} />;

  const tabButton = (value: Tab, text: string) => (
    <button type="button" role="tab" aria-selected={tab === value} class={chip(tab === value)} onClick={() => setTab(value)}>
      {text}
    </button>
  );
  return (
    <section class="group-view" aria-label={name}>
      <div class="group-page">
        <header>
          <div class="heading">
            <h1>{name}</h1>
            <span class="quiet">{countOf(channels.length, "channel")}</span>
          </div>
          {group && (
            <Popover label={`Edit ${group.name}`} class={`${PILL} push-right`} button="Edit">
              {(close) => <GroupMenu group={group} open close={close} />}
            </Popover>
          )}
          {view === UNGROUPED && channels.length > 0 && (
            <button
              ref={suggesting === false ? focusFirst : undefined}
              type="button"
              class={`${PILL} push-right`}
              onClick={() => setSuggesting(true)}
            >
              Suggest groups
              <Light on={PILL} />
            </button>
          )}
        </header>
        {view === UNGROUPED && refresh?.problem && (
          <p class="notice above" role="status">
            {refresh.problem}
          </p>
        )}
        {view === UNGROUPED && refresh?.partial && (
          <p class="notice above" role="status">
            YouTube didn't send all of your subscriptions. YouSubs will try again within the hour. You can add a missing
            channel with the Group button on its page.
          </p>
        )}
        <div class="view-bar">
          <div class="chips" role="tablist" aria-label={`${name} contents`}>
            {tabButton("videos", "Videos")}
            {tabButton("trending", "Trending")}
            {tabButton("channels", "Channels")}
          </div>
          {channels.length > 0 && (
            <SearchBox
              label={tab === "channels" ? "Search channels" : "Search videos"}
              search={search}
              onSearch={setSearch}
            />
          )}
          {tab !== "channels" && (
            <Popover label="Options" class={`options ${ROUND} push-right`} button={<OptionsIcon />}>
              {() => (
                <>
                  {account && (
                    <Switch
                      text="Hide watched"
                      on={hideWatched}
                      first
                      onChange={(hide) => void setHideWatched(account, hide).catch(() => {})}
                    />
                  )}
                  <Switch text="Show Shorts" on={showShorts} first={!account} onChange={setShowShorts} />
                  <Switch text="Show live and upcoming" on={showLive} onChange={setShowLive} />
                </>
              )}
            </Popover>
          )}
        </div>
        <div role="tabpanel">
          {tab !== "channels" && (
            <Videos
              trending={tab === "trending"}
              channels={channels}
              showShorts={showShorts}
              showLive={showLive}
              hideWatched={account !== null && hideWatched}
              watched={watchedHere}
              search={search}
              onLoaded={(videos) => void markSeen(view, videos)}
            />
          )}
          {tab === "channels" && (
            <Channels channels={channels} view={view} search={search} onChoosing={setChoosingFor} />
          )}
        </div>
      </div>
    </section>
  );
}
