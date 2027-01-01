import { useState } from "preact/hooks";
import { type UploadsList, uploadsListId } from "../addresses";
import { askYouTube } from "../bridge";
import type { Video } from "../feed";
import { fetchPage } from "../pages";
import { showMessage } from "../state";
import { menuFromPage } from "../youtube-data";
import { VideoMenuIcon } from "./icons";
import { ROUND } from "./looks";

const pages = new Map<string, Promise<unknown>>();

// Signed in, because the items depend on the account.
function playlist(id: string): Promise<unknown> {
  const page = pages.get(id) ?? fetchPage(`/playlist?list=${id}`);
  pages.set(id, page);
  page.catch(() => pages.delete(id));
  return page;
}

// The first list has every upload. On a channel with many Shorts, older videos are only in the list without them.
async function readMenu({ id, isShort, channel }: Video): Promise<unknown> {
  const lists: UploadsList[] = isShort ? ["UUSH", "UU"] : ["UU", "UULF"];
  for (const list of lists) {
    const menu = menuFromPage(await playlist(uploadsListId(channel.id, list)), id);
    if (menu) return menu;
  }
  return null;
}

export function VideoMenuButton({ video }: { video: Video }) {
  const [loading, setLoading] = useState(false);
  const open = async (button: HTMLButtonElement) => {
    if (loading || askYouTube("menu", { id: video.id })) return;
    setLoading(true);
    const menu = await readMenu(video).catch(() => null);
    setLoading(false);
    // Someone who has gone on to something else doesn't want a menu any more. Not every click moves the focus here.
    const focused = (button.getRootNode() as ShadowRoot).activeElement ?? document.activeElement;
    if (!button.isConnected || (focused !== button && focused !== document.body)) return;
    if (!menu || !askYouTube("menu", { id: video.id, menu })) showMessage("Couldn't open YouTube's menu. Try again.");
  };
  return (
    <button
      type="button"
      class={`video-menu ${ROUND}`}
      data-menu-of={video.id}
      aria-label={`More actions for ${video.title}`}
      aria-haspopup="menu"
      aria-busy={loading}
      onClick={(event) => void open(event.currentTarget)}
    >
      <VideoMenuIcon />
    </button>
  );
}
