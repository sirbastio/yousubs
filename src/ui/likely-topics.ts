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
  // Found while the menu was already in use, so nothing in it may move or lose focus.
  late: boolean;
}

const none: Fitting = { topics: [], learned: {}, late: false };
const LONGEST_PAUSE = 2500;

// Undefined while the menu waits, which is not for long: a slow answer is added once it is there.
export function useLikelyTopics(library: Library, channel: PageChannel): Fitting | undefined {
  const canSuggest = groupsOf(library, channel.id).length === 0;
  const [fitting, setFitting] = useState<Fitting | undefined>(canSuggest ? undefined : none);
  useEffect(() => {
    if (!canSuggest) return;
    const openAnyway = () => setFitting((found) => found ?? none);
    const tooLong = setTimeout(openAnyway, LONGEST_PAUSE);
    Promise.all([likelyTopics(channel, readAbout), learnGroups(library, SOME)])
      .then(([topics, learned]) => setFitting((open) => ({ topics, learned, late: open !== undefined })))
      .catch(openAnyway);
    return () => clearTimeout(tooLong);
  }, []);
  return fitting;
}
