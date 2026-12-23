import type { ChannelRef } from "../library";
import { useYouSubs } from "../state";

export function ChannelAvatar({ channel }: { channel: ChannelRef & { avatar?: string | null } }) {
  const { avatars } = useYouSubs();
  const url = avatars[channel.id] ?? channel.avatar;
  return url ? (
    <img class="avatar" src={url} alt="" loading="lazy" />
  ) : (
    <span class="avatar letter" aria-hidden="true">
      {[...channel.name][0]?.toUpperCase()}
    </span>
  );
}
