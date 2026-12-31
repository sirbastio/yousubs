import { WAS_UPDATED } from "../wording";
import { Light } from "./light";
import { PILL } from "./looks";

// Chrome cuts open tabs off from an extension that is updated, so nothing saved can be read or changed there.
export const wasUpdated = (): boolean => !chrome.runtime?.id;

export function Updated() {
  return (
    <div class="empty" role="status">
      <p>{WAS_UPDATED}</p>
      <button type="button" class={PILL} onClick={() => location.reload()}>
        Reload
        <Light on={PILL} />
      </button>
    </div>
  );
}
