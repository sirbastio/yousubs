import { useRef, useState } from "preact/hooks";
import type { Video } from "../feed";
import { viewCount } from "../wording";
import { useColumns } from "./columns";
import { HoverPreview } from "./hover-preview";
import { ChevronIcon, ShortsIcon } from "./icons";
import { Link } from "./link";
import { Thumbnail } from "./thumbnail";
import { VideoMenuButton } from "./video-menu";
import { Light } from "./light";
import { OUTLINED } from "./looks";

const MORE_ROWS = 3;

function Short({ short }: { short: Video }) {
  const to = { kind: "short", id: short.id } as const;
  const card = useRef<HTMLLIElement>(null);
  return (
    <li ref={card} class="short">
      <Link to={to} class="thumbnail" label={short.title}>
        <Thumbnail id={short.id} isShort />
        <HoverPreview video={short} card={card} />
      </Link>
      <div class="short-about">
        <h3>
          <Link to={to}>{short.title}</Link>
        </h3>
        <p class="quiet">{viewCount(short.views)} views</p>
        <VideoMenuButton video={short} />
      </div>
    </li>
  );
}

export function ShortsShelf({ shorts }: { shorts: Video[] }) {
  const [columns, list] = useColumns();
  const [rows, setRows] = useState(1);
  const hasMore = shorts.length > columns * rows;
  return (
    <li class="shorts">
      <h2>
        <ShortsIcon /> Shorts
      </h2>
      <ul ref={list} aria-label="Shorts">
        {shorts.slice(0, columns * rows).map((short) => (
          <Short key={short.id} short={short} />
        ))}
      </ul>
      {(hasMore || rows > 1) && (
        <button
          type="button"
          class={`shorts-more ${OUTLINED}`}
          aria-expanded={!hasMore}
          onClick={({ currentTarget }) => {
            setRows(hasMore ? rows + MORE_ROWS : 1);
            if (!hasMore) requestAnimationFrame(() => currentTarget.scrollIntoView({ block: "nearest" }));
          }}
        >
          {hasMore ? "Show more" : "Show less"} <ChevronIcon />
          <Light on={OUTLINED} />
        </button>
      )}
    </li>
  );
}
