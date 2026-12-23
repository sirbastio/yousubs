import { useState } from "preact/hooks";
import type { ChannelRef } from "../library";
import { unsubscribe } from "../unsubscribe";
import { focusFirst } from "./focus";
import { Popover } from "./popover";

export function UnsubscribeButton({ account, channel }: { account: string; channel: ChannelRef }) {
  const [busy, setBusy] = useState(false);
  return (
    <Popover label={`Unsubscribe from ${channel.name}`} class="text-button" button="Unsubscribe">
      {(close) => (
        <div class="confirm">
          <p>Unsubscribe from {channel.name}?</p>
          <div class="form-actions">
            <button ref={focusFirst} type="button" class="text-button" onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              class="text-button strong"
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                await unsubscribe(account, channel);
                setBusy(false);
                close();
              }}
            >
              Unsubscribe
            </button>
          </div>
        </div>
      )}
    </Popover>
  );
}
