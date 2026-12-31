import type { ChannelRef } from "../library";
import { DIALOG_BUTTON_STRONG } from "./looks";

export const SHOW_EVERY = 500;

export function StillLoading({ loaded, total }: { loaded: number; total: number }) {
  return (
    <p
      class="still-loading quiet"
      role="progressbar"
      aria-label="Loading videos"
      aria-valuenow={loaded}
      aria-valuemax={total}
    >
      Loaded {loaded} of {total} channels…
    </p>
  );
}

export function NotLoaded({ channels, onRetry }: { channels: ChannelRef[]; onRetry: () => void }) {
  return (
    <p class="notice" role="status">
      Couldn't load videos from {channels.map((channel) => channel.name).join(", ")}.
      <button type="button" class={DIALOG_BUTTON_STRONG} onClick={onRetry}>
        Try again
      </button>
    </p>
  );
}
