import { useEffect } from "preact/hooks";
import { askYouTube } from "../bridge";
import type { ChannelRef } from "../library";
import { DIALOG_BUTTON_STRONG } from "./looks";

// What is ready sooner than this needs no bar.
const BAR_AFTER = 100;
let barsWanted = 0;

function wantBar(change: 1 | -1): void {
  const before = barsWanted;
  barsWanted += change;
  if (before === 0 || barsWanted === 0) askYouTube("loading", barsWanted > 0);
}

// YouTube's red bar, for as long as anything is loading.
export function useLoadingBar(isLoading: boolean): void {
  useEffect(() => {
    if (!isLoading) return;
    let shown = false;
    const soon = setTimeout(() => {
      shown = true;
      wantBar(1);
    }, BAR_AFTER);
    return () => {
      clearTimeout(soon);
      if (shown) wantBar(-1);
    };
  }, [isLoading]);
}

export function ComingVideos({ count }: { count: number }) {
  return Array.from({ length: count }, (_, at) => <li key={at} class="video-coming" aria-hidden="true" />);
}

interface NotLoadedProps {
  channels: ChannelRef[];
  onRetry: () => void;
}

export function NotLoaded({ channels, onRetry }: NotLoadedProps) {
  return (
    <p class="notice" role="status">
      Couldn't load videos from {channels.map((channel) => channel.name).join(", ")}.
      <button type="button" class={DIALOG_BUTTON_STRONG} onClick={onRetry}>
        Try again
      </button>
    </p>
  );
}
