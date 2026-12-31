import { useEffect, useState } from "preact/hooks";
import { type Library, groupsOf } from "../library";
import { type LikelyTopics, SOME, learnGroups, likelyTopics } from "../suggest";
import type { Learned } from "../topics";
import type { PageChannel } from "../youtube-data";
import { readFeed, readUploads } from "./videos";

type Fitting = LikelyTopics & { learned: Learned };

const none: Fitting = { sure: [], likely: [], learned: {} };

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useLikelyTopics(library: Library, channel: PageChannel): Fitting | undefined {
  const canSuggest = groupsOf(library, channel.id).length === 0;
  const [topics, setTopics] = useState<Fitting | undefined>(canSuggest ? undefined : none);
  useEffect(() => {
    if (!canSuggest) return;
    Promise.all([likelyTopics(channel, readFeed, readUploads), learnGroups(library, SOME)])
      .then(([topics, learned]) => setTopics({ ...topics, learned }))
      .catch(() => setTopics(none));
  }, []);
  return topics;
}
