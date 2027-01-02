import { useEffect, useState } from "preact/hooks";
import { type Video, latestVideos, ofLastTwoWeeks, trendingFirst } from "../feed";
import { readHistoryWhileOpen } from "../history";
import { newVideosIn } from "../latest";
import { type Channel, type Group, channelsIn } from "../library";
import { rememberedFeeds, useYouSubs } from "../state";
import { noTrending } from "../wording";
import { type ListedCard, WATCHED_FROM } from "../youtube-data";
import { useColumns } from "./columns";
import { GroupCount } from "./group-count";
import { GroupIcon } from "./group-icon";
import { Link } from "./link";
import { ComingVideos, NotLoaded, useLoadingBar } from "./loading";
import { MoreWhenNear, VideoCard, useFeeds, useLengths, useListed, usePercent } from "./videos";

// About a row, so that a visit reads few groups that are never looked at.
const LOAD_AHEAD = "500px";

interface TrendingProps {
  channels: Channel[];
  remembered: Record<string, Video[]> | null;
  listed: Map<string, ListedCard>;
}

function Trending({ channels, remembered, listed }: TrendingProps) {
  const { account, watched, showLive } = useYouSubs();
  const watchedHere = account ? watched[account] : undefined;
  const hideWatched = account !== null && !watchedHere?.off;
  const [near, setNear] = useState(false);
  const [result, retry] = useFeeds(channels, { ready: near });
  const [columns, list] = useColumns();
  const percentOf = usePercent(watchedHere, listed);

  const uploads = channels.flatMap(({ id }) => result?.fresh[id] ?? remembered?.[id] ?? []);
  const found = ofLastTwoWeeks(uploads, Date.now());
  const unwatched = hideWatched ? found.filter(({ id }) => percentOf(id) < WATCHED_FROM) : found;
  const regular = trendingFirst(latestVideos(unwatched), uploads, Date.now());
  const finished = result?.waiting === 0;
  const aboutOf = useLengths(regular, columns, listed, finished);
  const videos = showLive ? regular : regular.filter((video) => !aboutOf(video).isLive);
  const failed = finished ? result.failed : [];
  useLoadingBar(near && !finished && (videos.length === 0 || !result?.settled));
  return (
    <>
      {!near && <MoreWhenNear onNear={() => setNear(true)} ahead={LOAD_AHEAD} />}
      {failed.length > 0 && <NotLoaded channels={failed} onRetry={retry} />}
      {finished && videos.length === 0 ? (
        failed.length < channels.length && <p class="quiet">{noTrending(found, unwatched)}</p>
      ) : (
        <ul ref={list} class="videos" aria-label="Trending videos" aria-busy={near && !finished}>
          {videos.slice(0, columns).map((video) => (
            <VideoCard
              key={video.id}
              video={video}
              length={aboutOf(video).length}
              percent={percentOf(video.id)}
              colours={listed.get(video.id)?.colours}
            />
          ))}
          {videos.length === 0 && <ComingVideos count={columns} />}
        </ul>
      )}
    </>
  );
}

interface RowProps extends Omit<TrendingProps, "channels"> {
  group: Group;
}

function GroupRow({ group: { id, name, icon }, ...known }: RowProps) {
  const { library, account, latest, showLive } = useYouSubs();
  const channels = channelsIn(library, id);
  const latestHere = account ? latest[account] : undefined;
  const hasNew = newVideosIn(latestHere, library, [id], showLive).count > 0;
  return (
    <section class="group-row" aria-label={name}>
      <header>
        <h2>
          <Link to={{ kind: "group", view: id }}>
            <GroupIcon icon={icon} /> <span>{name}</span>
          </Link>
        </h2>
        {hasNew && <GroupCount library={library} view={id} latest={latestHere} />}
      </header>
      {channels.length > 0 ? (
        <Trending channels={channels} {...known} />
      ) : (
        <p class="quiet">No channels yet. Use the Group button on any channel or video.</p>
      )}
    </section>
  );
}

export function GroupsPage() {
  const { library, account, watched } = useYouSubs();
  const { groups } = library;
  const [remembered, setRemembered] = useState<Record<string, Video[]> | null>(null);
  const listed = useListed();
  const grouped = groups.flatMap(({ id }) => channelsIn(library, id));
  const hasVideosToHide = grouped.length > 0 && !(account && watched[account]?.off);
  useEffect(() => void rememberedFeeds(grouped).then(setRemembered, () => {}), []);
  useEffect(() => {
    if (account && hasVideosToHide) return readHistoryWhileOpen(account);
  }, [account, hasVideosToHide]);
  return (
    <section class="group-view" aria-label="Groups">
      <div class="group-page">
        <header>
          <div class="heading">
            <h1>Groups</h1>
            <span class="quiet">Trending videos</span>
          </div>
        </header>
        {groups.length === 0 && (
          <p class="empty">No groups yet. To make one, press New group under Groups in YouTube's sidebar.</p>
        )}
        {groups.map((group) => (
          <GroupRow key={group.id} group={group} remembered={remembered} listed={listed} />
        ))}
      </div>
    </section>
  );
}
