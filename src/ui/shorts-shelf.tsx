import { useLayoutEffect, useRef, useState } from "preact/hooks";
import type { Video } from "../feed";
import { viewCount } from "../wording";
import { ChevronIcon } from "./icons";
import { Link } from "./link";
import { Thumbnail } from "./thumbnail";

const MORE_ROWS = 3;

function Short({ short }: { short: Video }) {
  const to = { kind: "short", id: short.id } as const;
  return (
    <li class="short">
      <Link to={to} class="thumbnail" label={short.title}>
        <Thumbnail id={short.id} isShort />
      </Link>
      <h3>
        <Link to={to}>{short.title}</Link>
      </h3>
      <p class="quiet">{viewCount(short.views)} views</p>
    </li>
  );
}

export function ShortsShelf({ shorts }: { shorts: Video[] }) {
  const list = useRef<HTMLUListElement>(null);
  const [columns, setColumns] = useState(1);
  const [rows, setRows] = useState(1);
  useLayoutEffect(() => {
    const count = () => setColumns(getComputedStyle(list.current!).gridTemplateColumns.split(" ").length);
    const resized = new ResizeObserver(count);
    resized.observe(list.current!);
    count();
    return () => resized.disconnect();
  }, []);
  const hasMore = shorts.length > columns * rows;
  return (
    <li class="shorts">
      <h2>Shorts</h2>
      <ul ref={list} aria-label="Shorts">
        {shorts.slice(0, columns * rows).map((short) => (
          <Short key={short.id} short={short} />
        ))}
      </ul>
      {(hasMore || rows > 1) && (
        <button
          type="button"
          class="shorts-more"
          aria-expanded={!hasMore}
          onClick={({ currentTarget }) => {
            setRows(hasMore ? rows + MORE_ROWS : 1);
            if (!hasMore) requestAnimationFrame(() => currentTarget.scrollIntoView({ block: "nearest" }));
          }}
        >
          {hasMore ? "Show more" : "Show less"} <ChevronIcon />
        </button>
      )}
    </li>
  );
}
