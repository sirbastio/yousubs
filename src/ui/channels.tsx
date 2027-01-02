import { useRef, useState } from "preact/hooks";
import { type Channel, UNGROUPED } from "../library";
import { removeFromGroup } from "../remove-from-group";
import { searchFor, setTicked, toggleShown } from "../search";
import { useYouSubs } from "../state";
import { ChannelAvatar } from "./channel-avatar";
import { AddSelectedButton, AddToGroupButton } from "./group-picker";
import { InactiveMark, useLastUploads } from "./inactive-mark";
import { Link } from "./link";
import { UnsubscribeButton } from "./unsubscribe-button";
import { PILL_SMALL, TEXT_BUTTON } from "./looks";

interface Props {
  channels: Channel[];
  view: string;
  search: string;
  onChoosing: (channelId: string | undefined) => void;
}

export function Channels({ channels, view, search, onChoosing }: Props) {
  const { account, avatars } = useYouSubs();
  const isSubscribed = ({ subscribedBy }: Channel) => account !== null && subscribedBy.includes(account);
  const lastUploads = useLastUploads(channels);
  const [chosen, setChosen] = useState<string[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const selected = channels.filter(({ id }) => chosen.includes(id));
  const matches = searchFor(search);
  const shown = channels.filter(({ name }) => matches(name));
  const selectedShown = selected.filter((channel) => shown.includes(channel));
  const notShown = selected.length - selectedShown.length;
  const clearSelected = () => {
    setChosen([]);
    list.current?.focus({ preventScroll: true });
  };
  if (channels.length === 0) {
    return (
      <p class="empty">
        {view === UNGROUPED
          ? "Nothing here. Subscriptions you haven't put in a group show up here by themselves."
          : "No channels yet. Use the Group button on any channel or video."}
      </p>
    );
  }
  const noMatch = shown.length === 0 && (
    <p class="empty" role="status">
      No channels match “{search.trim()}”.
    </p>
  );
  const rows = (
    <ul ref={list} class="channels" tabIndex={-1} aria-label="Channels">
      {shown.map((channel) => (
        <li key={channel.id} class="channel">
          {view === UNGROUPED && (
            <label class="select">
              <input
                type="checkbox"
                aria-label={`Select ${channel.name}`}
                checked={chosen.includes(channel.id)}
                onChange={(event) => setChosen(setTicked(chosen, channel.id, event.currentTarget.checked))}
              />
            </label>
          )}
          <Link to={{ kind: "channel", id: channel.id }} class="channel-link">
            <ChannelAvatar channel={channel} />
            <span class="channel-name">{channel.name}</span>
            <InactiveMark last={lastUploads[channel.id]} />
          </Link>
          <AddToGroupButton
            look="small"
            channels={[{ id: channel.id, name: channel.name, avatar: avatars[channel.id] ?? null }]}
            onOpen={(open) => onChoosing(open ? channel.id : undefined)}
          />
          {view !== UNGROUPED && (
            <button
              type="button"
              class={TEXT_BUTTON}
              aria-label={`Remove ${channel.name} from this group`}
              onClick={() => void removeFromGroup(channel, view)}
            >
              Remove
            </button>
          )}
          {view === UNGROUPED && account && isSubscribed(channel) && (
            <UnsubscribeButton
              account={account}
              channels={[channel]}
              label={`Unsubscribe from ${channel.name}`}
              class={TEXT_BUTTON}
            />
          )}
        </li>
      ))}
    </ul>
  );
  if (view !== UNGROUPED) return noMatch || rows;
  return (
    <>
      {(shown.length > 0 || selected.length > 0) && (
        <div class="select-bar">
          <label class="select">
            <input
              type="checkbox"
              disabled={shown.length === 0}
              checked={shown.length > 0 && selectedShown.length === shown.length}
              indeterminate={selectedShown.length > 0 && selectedShown.length < shown.length}
              onChange={(event) => {
                event.currentTarget.checked = selectedShown.length === 0;
                setChosen(toggleShown(chosen, shown.map(({ id }) => id)));
              }}
            />
            <span aria-live="polite">
              {selected.length > 0 ? `${selected.length} selected` : "Select all"}
              {notShown > 0 && `, ${notShown} not shown`}
            </span>
          </label>
          {selected.length > 0 && (
            <AddSelectedButton channels={selected} onAdded={clearSelected} />
          )}
          {account && selected.some(isSubscribed) && (
            <UnsubscribeButton
              account={account}
              channels={selected.filter(isSubscribed)}
              label="Unsubscribe from selected channels"
              class={PILL_SMALL}
              onDone={clearSelected}
            />
          )}
        </div>
      )}
      {noMatch}
      {rows}
    </>
  );
}
