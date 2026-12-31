import { useEffect, useState } from "preact/hooks";
import { type Library, groupsOf } from "../library";
import { type LikelyTopics, likelyTopics } from "../suggest";
import type { PageChannel } from "../youtube-data";
import { readFeed, readUploads } from "./videos";

const none: LikelyTopics = { sure: [], likely: [] };

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useLikelyTopics(library: Library, channel: PageChannel): LikelyTopics | undefined {
  const canSuggest = groupsOf(library, channel.id).length === 0;
  const [topics, setTopics] = useState<LikelyTopics | undefined>(canSuggest ? undefined : none);
  useEffect(() => {
    if (!canSuggest) return;
    likelyTopics(channel, readFeed, readUploads)
      .then(setTopics)
      .catch(() => setTopics(none));
  }, []);
  return topics;
}
