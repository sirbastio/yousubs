import { useState } from "preact/hooks";
import type { ChannelRef } from "../library";
import { unsubscribe } from "../unsubscribe";
import { nameOrCount } from "../wording";
import { focusFirst } from "./focus";
import { Popover } from "./popover";
import { DIALOG_BUTTON, DIALOG_BUTTON_STRONG } from "./looks";

interface Props {
  account: string;
  channels: ChannelRef[];
  label: string;
  class: string;
  onDone?: () => void;
}

export function UnsubscribeButton({ account, channels, label, class: look, onDone }: Props) {
  const [busy, setBusy] = useState(false);
  return (
    <Popover label={label} class={look} button="Unsubscribe">
      {(close) => (
        <div class="confirm">
          <p>Unsubscribe from {nameOrCount(channels)}?</p>
          {channels.length > 1 && (
            <ul class="leaving quiet">
              {channels.map(({ id, name }) => (
                <li key={id}>{name}</li>
              ))}
            </ul>
          )}
          <div class="form-actions">
            <button ref={focusFirst} type="button" class={DIALOG_BUTTON} onClick={close}>
              Cancel
            </button>
            <button
              type="button"
              class={DIALOG_BUTTON_STRONG}
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const done = await unsubscribe(account, channels);
                setBusy(false);
                close();
                if (done) onDone?.();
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
