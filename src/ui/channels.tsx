import { type Channel, UNGROUPED, setMembership } from "../library";
import { changeLibrary, useYouSubs } from "../state";
import { ChannelAvatar } from "./channel-avatar";
import { AddToGroupButton } from "./group-picker";
import { Link } from "./link";
import { UnsubscribeButton } from "./unsubscribe-button";

export function Channels({ channels, view }: { channels: Channel[]; view: string }) {
  const { account, avatars } = useYouSubs();
  if (channels.length === 0) {
    return (
      <p class="empty">
        {view === UNGROUPED
          ? "Nothing here. Subscriptions you haven't put in a group show up here by themselves."
          : "No channels yet. Use the Add to group button on any channel or video."}
      </p>
    );
  }
  return (
    <ul class="channels">
      {channels.map((channel) => (
        <li key={channel.id} class="channel">
          <Link to={{ kind: "channel", id: channel.id }} class="channel-link">
            <ChannelAvatar channel={channel} />
            <span>{channel.name}</span>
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
}
