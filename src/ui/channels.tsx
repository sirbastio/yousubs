import { type Channel, UNGROUPED, removeChannels, setMembership } from "../library";
import { changeLibrary, useYouSubs } from "../state";
import { ChannelAvatar } from "./channel-avatar";
import { AddToGroupButton } from "./group-picker";
import { Link } from "./link";

export function Channels({ channels, view }: { channels: Channel[]; view: string }) {
  const { avatars } = useYouSubs();
  if (channels.length === 0) {
    return (
      <p class="empty">
        {view === UNGROUPED
          ? "Nothing here. Your YouTube subscriptions land here by themselves, and so do channels that leave their last group."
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
          <button
            type="button"
            class="text-button"
            aria-label={view === UNGROUPED ? `Remove ${channel.name} from YouSubs` : `Take ${channel.name} out of this group`}
            onClick={() =>
              changeLibrary((library) =>
                view === UNGROUPED
                  ? removeChannels(library, [channel.id])
                  : setMembership(library, channel, view, false),
              )
            }
          >
            {view === UNGROUPED ? "Remove" : "Take out"}
          </button>
        </li>
      ))}
    </ul>
  );
}
