import { useEffect, useState } from "preact/hooks";
import { type ChannelRef, type Group, type Library, groupsOf } from "../library";
import { guessFromSaved } from "../suggest";
import { groupOn } from "../topics";

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useSuggestedGroup(library: Library, channel: ChannelRef): Group | null | undefined {
  const canSuggest = library.groups.length > 0 && groupsOf(library, channel.id).length === 0;
  const [suggested, setSuggested] = useState<Group | null | undefined>(canSuggest ? undefined : null);
  useEffect(() => {
    if (!canSuggest) return;
    guessFromSaved([channel])
      .then(({ guess }) => {
        const topic = guess(channel);
        setSuggested((topic && groupOn(library.groups, topic)) ?? null);
      })
      .catch(() => setSuggested(null));
  }, []);
  return suggested;
}
