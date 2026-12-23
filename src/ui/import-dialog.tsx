import { useEffect, useRef, useState } from "preact/hooks";
import { askYouTube } from "../bridge";
import {
  type Channel,
  UNGROUPED,
  importSubscriptions,
  keepUnsubscribed,
  removeChannels,
  unsubscribedSince,
} from "../library";
import { changeLibrary, currentLibrary, rememberAvatars } from "../state";
import { type SubscriptionList, type SubscriptionPage, readSubscriptions } from "../subscription-list";
import { openDestination, takeImportChoice } from "./link";

const LOOK_EVERY = 500;
const nothingYet: SubscriptionPage = { signedIn: true, rows: 0, channels: [], more: true, sidebar: [] };

type Step =
  | { kind: "ready" }
  | { kind: "reading"; count: number }
  | { kind: "stopped"; reason: string }
  | { kind: "done"; found: number; added: number; complete: boolean; gone: Channel[] };

const stoppedBecause: Record<Exclude<SubscriptionList["status"], "read">, string> = {
  "signed-out": "Sign in to YouTube first, then import again.",
  empty: "YouTube didn't show any subscriptions. If you have some, reload the page and import again.",
};

async function runImport(onProgress: (count: number) => void): Promise<Step> {
  const list = await readSubscriptions({
    look: () => askYouTube("subscriptions", null) ?? nothingYet,
    loadMore: () => window.scrollTo(0, document.documentElement.scrollHeight),
    pause: () => new Promise((resolve) => setTimeout(resolve, LOOK_EVERY)),
    onProgress,
  });
  if (list.status !== "read") return { kind: "stopped", reason: stoppedBecause[list.status] };
  let added = 0;
  const saved = await changeLibrary((library) => {
    added = list.channels.filter((channel) => !library.channels[channel.id]).length;
    return importSubscriptions(library, list.channels);
  });
  if (!saved) return { kind: "stopped", reason: "Your subscriptions weren't saved." };
  await rememberAvatars(list.channels);
  const gone = list.complete ? unsubscribedSince(currentLibrary(), list.channels) : [];
  return { kind: "done", found: list.channels.length, added, complete: list.complete, gone };
}

function Unsubscribed({ gone, onDone }: { gone: Channel[]; onDone: () => void }) {
  const [chosen, setChosen] = useState<string[]>([]);
  const finish = async (removeIds: string[]) => {
    const keptIds = gone.map((channel) => channel.id).filter((id) => !removeIds.includes(id));
    if (await changeLibrary((library) => keepUnsubscribed(removeChannels(library, removeIds), keptIds))) onDone();
  };
  return (
    <>
      <p>You've unsubscribed from these since your last import. Tick any you want to remove from YouSubs.</p>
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
        <button type="button" class="text-button" onClick={() => finish([])}>
          Keep all
        </button>
        <button type="button" class="text-button strong" disabled={chosen.length === 0} onClick={() => finish(chosen)}>
          Remove {chosen.length || ""} ticked
        </button>
      </div>
    </>
  );
}

export function ImportDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const [step, setStep] = useState<Step>({ kind: "ready" });
  const openUngrouped = () => openDestination({ kind: "group", view: UNGROUPED });

  const begin = () => {
    setStep({ kind: "reading", count: 0 });
    void runImport((count) => setStep({ kind: "reading", count })).then(setStep);
  };

  useEffect(() => {
    dialog.current!.showModal();
    if (takeImportChoice()) begin();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby="import-title" onCancel={(event) => event.preventDefault()}>
      <h2 id="import-title">Import subscriptions</h2>
      {step.kind === "ready" && (
        <>
          <p>Add the channels you subscribe to on YouTube to Ungrouped?</p>
          <div class="form-actions">
            <button type="button" class="text-button" onClick={openUngrouped}>
              Cancel
            </button>
            <button type="button" class="text-button strong" onClick={begin}>
              Import
            </button>
          </div>
        </>
      )}
      {step.kind === "reading" && <p role="status">Reading your subscriptions… {step.count || ""}</p>}
      {step.kind === "stopped" && <p role="alert">{step.reason}</p>}
      {step.kind === "done" && (
        <p role="status">
          Found {step.found === 1 ? "1 subscription" : `${step.found} subscriptions`}. {step.added} new in Ungrouped.
        </p>
      )}
      {step.kind === "done" && !step.complete && (
        <p>YouTube may not have shown your whole list, so YouSubs didn't look for channels you've unsubscribed from.</p>
      )}
      {step.kind === "done" && step.gone.length > 0 ? (
        <Unsubscribed gone={step.gone} onDone={openUngrouped} />
      ) : (
        (step.kind === "done" || step.kind === "stopped") && (
          <div class="form-actions">
            <button type="button" class="text-button strong" onClick={openUngrouped}>
              Open Ungrouped
            </button>
          </div>
        )
      )}
    </dialog>
  );
}
