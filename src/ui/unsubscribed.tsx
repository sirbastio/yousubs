import { useState } from "preact/hooks";
import { type Channel, endSubscriptions, removeChannels } from "../library";
import { changeLibrary } from "../state";
import { DIALOG_BUTTON, DIALOG_BUTTON_STRONG } from "./looks";

interface Props {
  account: string;
  gone: Channel[];
  onDone: () => void;
}

export function Unsubscribed({ account, gone, onDone }: Props) {
  const [chosen, setChosen] = useState<string[]>([]);
  const finish = async (removeIds: string[]) => {
    const goneIds = gone.map((channel) => channel.id);
    const saved = await changeLibrary((library) =>
      removeChannels(endSubscriptions(library, account, goneIds), removeIds),
    );
    if (saved) onDone();
  };
  return (
    <div class="confirm">
      <p>You've unsubscribed from these on YouTube. Tick any you want to remove from YouSubs.</p>
      <ul class="gone">
        {gone.map((channel) => (
          <li key={channel.id}>
            <label class="picker-group">
              <input
                type="checkbox"
                checked={chosen.includes(channel.id)}
                onChange={(event) =>
                  setChosen(
                    event.currentTarget.checked ? [...chosen, channel.id] : chosen.filter((id) => id !== channel.id),
                  )
                }
              />
              <span>{channel.name}</span>
            </label>
          </li>
        ))}
      </ul>
      <div class="form-actions">
        <button type="button" class={DIALOG_BUTTON} onClick={() => finish([])}>
          Keep all
        </button>
        <button type="button" class={DIALOG_BUTTON_STRONG} disabled={chosen.length === 0} onClick={() => finish(chosen)}>
          Remove {chosen.length || ""} ticked
        </button>
      </div>
    </div>
  );
}
