import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import { type Channel, addToGroup, createGroup, groupNameProblem, groupsOf } from "../library";
import { setTicked } from "../search";
import { changeLibrary, newGroupId, useYouSubs } from "../state";
import { MOST, type SuggestedTopics, type TopicChannels, learnGroups, suggestTopics } from "../suggest";
import { type Learned, groupOn } from "../topics";
import { countOf } from "../wording";
import { ChannelAvatar } from "./channel-avatar";
import { focusFirst } from "./focus";
import { GroupIcon } from "./group-icon";
import { IconPicker } from "./icon-picker";
import { Popover } from "./popover";
import { readFeed, readPage } from "./videos";
import { Light } from "./light";
import { PILL, PILL_SMALL_FILLED } from "./looks";

const FEWEST_FOR_A_NEW_GROUP = 2;

interface SuggestedGroupProps extends TopicChannels {
  learned: Learned;
}

function SuggestedGroup({ topic, channels, lessLikely, learned }: SuggestedGroupProps) {
  const { library } = useYouSubs();
  const [name, setName] = useState(topic.name);
  const [icon, setIcon] = useState<string | undefined>(topic.icon);
  const [unticked, setUnticked] = useState(lessLikely.map(({ id }) => id));
  const [problem, setProblem] = useState<string | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const adding = useRef(false);
  const existing = useMemo(() => groupOn(library.groups, topic, learned), [library.groups]);
  if (added) {
    return (
      <p ref={focusFirst} class="suggested" tabIndex={-1}>
        {added}
      </p>
    );
  }
  const left = [...channels, ...lessLikely].filter(
    ({ id }) => library.channels[id] && !groupsOf(library, id).some((group) => group.id === existing?.id),
  );
  const ticked = left.filter(({ id }) => !unticked.includes(id));
  if (left.length === 0) return null;

  const groupName = existing?.name ?? name.trim();
  const add = async () => {
    if (adding.current || ticked.length === 0) return;
    const found = existing ? null : groupNameProblem(library, name);
    setProblem(found);
    if (found) return;
    adding.current = true;
    const id = existing?.id ?? newGroupId();
    const saved = await changeLibrary((library) =>
      addToGroup(existing ? library : createGroup(library, { id, name, ...(icon && { icon }) }), ticked, id),
    );
    adding.current = false;
    if (saved) setAdded(`Added ${countOf(ticked.length, "channel")} to ${groupName}.`);
  };
  return (
    <div class="suggested" role="group" aria-label={groupName}>
      <div class="suggested-head">
        {existing ? (
          <>
            <GroupIcon icon={existing.icon} />
            <h2>{existing.name}</h2>
          </>
        ) : (
          <>
            <Popover label={`Change icon for ${groupName}`} class="suggested-icon" button={<GroupIcon icon={icon} />}>
              {(close) => (
                <IconPicker
                  current={icon}
                  onChoose={(chosen) => {
                    setIcon(chosen);
                    close();
                  }}
                />
              )}
            </Popover>
            <input
              class="text-field"
              aria-label="Group name"
              aria-invalid={problem !== null}
              value={name}
              onInput={(event) => {
                setName(event.currentTarget.value);
                setProblem(null);
              }}
              onKeyDown={(event) => event.key === "Enter" && !event.isComposing && void add()}
            />
          </>
        )}
        <span class="quiet">{countOf(ticked.length, "channel")}</span>
        <button
          type="button"
          class={`${PILL_SMALL_FILLED} push-right`}
          aria-label={existing ? `Add to group ${groupName}` : `Add group ${groupName}`}
          disabled={ticked.length === 0}
          onClick={add}
        >
          {existing ? "Add to group" : "Add group"}
          <Light on={PILL_SMALL_FILLED} />
        </button>
      </div>
      {problem && (
        <p class="problem" role="alert">
          {problem}
        </p>
      )}
      <ul class="suggested-channels">
        {left.map((channel) => (
          <li key={channel.id}>
            <label class="select">
              <input
                type="checkbox"
                checked={!unticked.includes(channel.id)}
                onChange={(event) => setUnticked(setTicked(unticked, channel.id, !event.currentTarget.checked))}
              />
              <ChannelAvatar channel={channel} />
              <span class="channel-name" title={channel.name}>
                {channel.name}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}

interface Found extends SuggestedTopics {
  learned: Learned;
}

interface Props {
  channels: Channel[];
  onDone: () => void;
}

export function Suggestions({ channels, onDone }: Props) {
  const { library } = useYouSubs();
  const [reading, setReading] = useState({ read: 0, total: 0 });
  const [found, setFound] = useState<Found | null>(null);
  useEffect(() => {
    const leaving = new AbortController();
    const learning = learnGroups(library, MOST).catch(() => ({}));
    void suggestTopics(channels, {
      read: (channel) => readFeed(channel, true),
      readPage,
      onProgress: (read, total) => setReading({ read, total }),
      signal: leaving.signal,
    }).then(async ({ topics, unread }) => {
      const learned: Learned = await learning;
      const worthIt = topics.filter(
        ({ topic, channels }) => channels.length >= FEWEST_FOR_A_NEW_GROUP || groupOn(library.groups, topic, learned),
      );
      if (!leaving.signal.aborted) setFound({ topics: worthIt, unread, learned });
    });
    return () => leaving.abort();
  }, []);
  return (
    <section class="group-view" aria-label="Suggested groups">
      <div class="group-page">
        <header>
          <h1 ref={focusFirst} tabIndex={-1}>
            Suggested groups
          </h1>
          <button type="button" class={`${PILL} push-right`} onClick={onDone}>
            Done
            <Light on={PILL} />
          </button>
        </header>
        {!found && reading.total > 0 && (
          <p
            class="empty"
            role="progressbar"
            aria-label="Reading video titles"
            aria-valuenow={reading.read}
            aria-valuemax={reading.total}
          >
            Reading video titles: {reading.read} of {countOf(reading.total, "channel")}…
          </p>
        )}
        {found?.topics.length === 0 && (
          <p class="empty" role="status">
            No clear topics found. Your channels stay in Ungrouped.
          </p>
        )}
        {found?.topics.map((suggestion) => (
          <SuggestedGroup key={suggestion.topic.name} {...suggestion} learned={found.learned} />
        ))}
        {found && found.unread > 0 && (
          <p class="notice above" role="status">
            Couldn't load videos from {countOf(found.unread, "channel")}. Try again later to find more.
          </p>
        )}
      </div>
    </section>
  );
}
