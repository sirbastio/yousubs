import { useEffect, useState } from "preact/hooks";
import { type ChannelRef, type Group, type Library, groupsOf } from "../library";
import { guessFromSaved } from "../suggest";
import { groupOn } from "../topics";

// Decided once, when the menu opens, so that no row moves while it is being used. Undefined until then.
export function useSuggestedGroups(library: Library, channel: ChannelRef): Group[] | undefined {
  const canSuggest = library.groups.length > 0 && groupsOf(library, channel.id).length === 0;
  const [suggested, setSuggested] = useState<Group[] | undefined>(canSuggest ? undefined : []);
  useEffect(() => {
    if (!canSuggest) return;
    guessFromSaved([channel])
      .then(({ guess }) => {
        const groups = guess(channel).map((topic) => groupOn(library.groups, topic));
        setSuggested([...new Set(groups.filter((group) => group !== undefined))]);
      })
      .catch(() => setSuggested([]));
  }, []);
  return suggested;
}
