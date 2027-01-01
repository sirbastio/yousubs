import { type Latest, newVideosIn } from "../latest";
import { type Library, channelsIn } from "../library";
import { useYouSubs } from "../state";
import { newCount } from "../wording";

interface Props {
  library: Library;
  view: string;
  latest: Latest | undefined;
}

export function GroupCount({ library, view, latest }: Props) {
  const { showLive } = useYouSubs();
  const found = newVideosIn(latest, library, [view], showLive);
  if (found.count === 0) return <span class="side-count">{channelsIn(library, view).length}</span>;
  const count = newCount(found);
  return (
    <span class="side-count side-new" role="img" aria-label={`${count} new ${count === "1" ? "video" : "videos"}`}>
      {count}
    </span>
  );
}
