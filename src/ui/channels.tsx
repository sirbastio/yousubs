import { useRef, useState } from "preact/hooks";
import { type Channel, UNGROUPED, setMembership } from "../library";
import { changeLibrary, useYouSubs } from "../state";
import { ChannelAvatar } from "./channel-avatar";
import { AddSelectedButton, AddToGroupButton } from "./group-picker";
import { Link } from "./link";
import { UnsubscribeButton } from "./unsubscribe-button";

interface Props {
  channels: Channel[];
  view: string;
  notes?: Record<string, string>;
}

export function Channels({ channels, view, notes = {} }: Props) {
  const { account, avatars } = useYouSubs();
  const [chosen, setChosen] = useState<string[]>([]);
  const list = useRef<HTMLUListElement>(null);
  const selected = channels.filter(({ id }) => chosen.includes(id));
  if (channels.length === 0) {
    return (
      <p class="empty">
        {view === UNGROUPED
          ? "Nothing here. Subscriptions you haven't put in a group show up here by themselves."
          : "No channels yet. Use the Add to group button on any channel or video."}
      </p>
    );
  }
  const rows = (
    <ul ref={list} class="channels" tabIndex={-1} aria-label="Channels">
      {channels.map((channel) => (
        <li key={channel.id} class="channel">
          {view === UNGROUPED && (
            <label class="select">
              <input
                type="checkbox"
                aria-label={`Select ${channel.name}`}
                checked={chosen.includes(channel.id)}
                onChange={(event) =>
                  setChosen(
                    event.currentTarget.checked ? [...chosen, channel.id] : chosen.filter((id) => id !== channel.id),
                  )
                }
              />
            </label>
          )}
          <Link to={{ kind: "channel", id: channel.id }} class="channel-link">
            <ChannelAvatar channel={channel} />
            <span>
              {channel.name}
              {notes[channel.id] && <small class="quiet">{notes[channel.id]}</small>}
            </span>
          </Link>
          <AddToGroupButton
            look="small"
            channels={[{ id: channel.id, name: channel.name, avatar: avatars[channel.id] ?? null }]}
          />
          {view !== UNGROUPED && (
            <button
              type="button"
              class="text-button"
              aria-label={`Take ${channel.name} out of this group`}
              onClick={() => changeLibrary((library) => setMembership(library, channel, view, false))}
            >
              Take out
            </button>
          )}
          {view === UNGROUPED && account && channel.subscribedBy.includes(account) && (
            <UnsubscribeButton account={account} channel={channel} />
          )}
        </li>
      ))}
    </ul>
  );
  if (view !== UNGROUPED) return rows;
  return (
    <>
      <div class="select-bar">
        <label class="select">
          <input
            type="checkbox"
            checked={selected.length === channels.length}
            indeterminate={selected.length > 0 && selected.length < channels.length}
            onChange={(event) => {
              const all = selected.length === 0;
              event.currentTarget.checked = all;
              setChosen(all ? channels.map(({ id }) => id) : []);
            }}
          />
          <span aria-live="polite">{selected.length > 0 ? `${selected.length} selected` : "Select all"}</span>
        </label>
        {selected.length > 0 && (
          <AddSelectedButton
            channels={selected}
            onAdded={() => {
              setChosen([]);
              list.current?.focus({ preventScroll: true });
            }}
          />
        )}
      </div>
      {rows}
    </>
  );
}
