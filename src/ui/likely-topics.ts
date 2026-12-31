import { useEffect, useState } from "preact/hooks";
import { type Library, groupsOf } from "../library";
import { SOME, learnGroups, likelyTopics } from "../suggest";
import type { Topic } from "../topic-words";
import type { Learned } from "../topics";
import type { PageChannel } from "../youtube-data";
import { readAbout } from "./videos";

interface Fitting {
  topics: Topic[];
  learned: Learned;
}

const none: Fitting = { topics: [], learned: {} };

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useLikelyTopics(library: Library, channel: PageChannel): Fitting | undefined {
  const canSuggest = groupsOf(library, channel.id).length === 0;
  const [topics, setTopics] = useState<Fitting | undefined>(canSuggest ? undefined : none);
  useEffect(() => {
    if (!canSuggest) return;
    Promise.all([likelyTopics(channel, readAbout), learnGroups(library, SOME)])
      .then(([topics, learned]) => setTopics({ topics, learned }))
      .catch(() => setTopics(none));
  }, []);
  return topics;
}
