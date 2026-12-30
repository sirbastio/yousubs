import { useEffect, useState } from "preact/hooks";
import { type ChannelRef, type Library, groupsOf } from "../library";
import { guessFromSaved } from "../suggest";
import type { Topic } from "../topic-words";

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useLikelyTopics(library: Library, channel: ChannelRef): Topic[] | undefined {
  const canSuggest = groupsOf(library, channel.id).length === 0;
  const [topics, setTopics] = useState<Topic[] | undefined>(canSuggest ? undefined : []);
  useEffect(() => {
    if (!canSuggest) return;
    guessFromSaved([channel])
      .then(({ guess }) => setTopics(guess(channel)))
      .catch(() => setTopics([]));
  }, []);
  return topics;
}
