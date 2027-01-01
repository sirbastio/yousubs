import { useEffect, useRef, useState } from "preact/hooks";
import { addSharedGroup } from "../library";
import { type SharedGroup, decodeGroup } from "../share";
import { changeLibrary, newGroupId } from "../state";
import { countOf } from "../wording";
import { ChannelAvatar } from "./channel-avatar";
import { GroupIcon } from "./group-icon";
import { Link, openDestination } from "./link";
import { Light } from "./light";
import { PILL_FILLED } from "./looks";

export function SharedGroupView({ code }: { code: string }) {
  const [group, setGroup] = useState<SharedGroup | null>();
  const adding = useRef(false);
  useEffect(() => void decodeGroup(code).then(setGroup), [code]);
  if (group === undefined) return null;
  if (group === null) return <p class="empty">This link doesn't work.</p>;

  const { channels, ...details } = group;
  const add = async () => {
    if (adding.current) return;
    adding.current = true;
    const id = newGroupId();
    adding.current = await changeLibrary((library) => addSharedGroup(library, { id, ...details }, channels));
    if (adding.current) openDestination({ kind: "group", view: id });
  };
  return (
    <section class="group-view" aria-label={group.name}>
      <div class="group-page">
        <header>
          <GroupIcon icon={group.icon} />
          <div class="heading">
            <h1>{group.name}</h1>
            <span class="quiet">{countOf(channels.length, "channel")}</span>
          </div>
          <button type="button" class={`${PILL_FILLED} push-right`} onClick={add}>
            Add group
            <Light on={PILL_FILLED} />
          </button>
        </header>
        <ul class="channels" aria-label="Channels">
          {channels.map((channel) => (
            <li key={channel.id} class="channel">
              <Link to={{ kind: "channel", id: channel.id }} class="channel-link">
                <ChannelAvatar channel={channel} />
                <span class="channel-name">{channel.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
