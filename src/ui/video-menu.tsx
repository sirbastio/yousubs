import { useState } from "preact/hooks";
import { askYouTube } from "../bridge";
import type { Video } from "../feed";
import { showMessage } from "../state";
import { pageData } from "../subscriptions";
import { menuFromPage } from "../youtube-data";
import { VideoMenuIcon } from "./icons";

const pages = new Map<string, Promise<unknown>>();

// Signed in, because the items depend on the account.
function playlist(list: string): Promise<unknown> {
  const read = async () => {
    const response = await fetch(`/playlist?list=${list}`);
    if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
    return pageData(await response.text());
  };
  const page = pages.get(list) ?? read();
  pages.set(list, page);
  page.catch(() => pages.delete(list));
  return page;
}

// The first list has every upload. On a channel with many Shorts, older videos are only in the list without them.
async function readMenu({ id, isShort, channel }: Video): Promise<unknown> {
  for (const kind of isShort ? ["UUSH", "UU"] : ["UU", "UULF"]) {
    const menu = menuFromPage(await playlist(channel.id.replace(/^UC/, kind)), id);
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
    const { activeElement } = button.getRootNode() as ShadowRoot;
    if (activeElement !== button) return;
    if (!menu || !askYouTube("menu", { id: video.id, menu })) showMessage("Couldn't open YouTube's menu. Try again.");
  };
  return (
    <button
      type="button"
      class="video-menu"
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
