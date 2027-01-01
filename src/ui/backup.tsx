import { useRef, useState } from "preact/hooks";
import { YOUTUBE } from "../addresses";
import { importGroups, readBackup, whatWasAdded, writeBackup } from "../backup";
import { currentLibrary, saveLibrary, useYouSubs } from "../state";

function exportGroups(): void {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob([writeBackup(currentLibrary())], { type: "application/json" }));
  link.download = `yousubs-groups-${new Date().toLocaleDateString("sv")}.json`;
  link.click();
}

// Choosing a file closes a popup on some systems, so importing has a tab of its own.
export const IMPORT_PAGE = "#import";

export function BackupButtons({ openTab }: { openTab: (url: string) => void }) {
  const { library } = useYouSubs();
  return (
    <>
      <button type="button" class="text-button" disabled={library.groups.length === 0} onClick={exportGroups}>
        Export groups
      </button>
      <button type="button" class="text-button" onClick={() => openTab(chrome.runtime.getURL(`popup.html${IMPORT_PAGE}`))}>
        Import groups
      </button>
    </>
  );
}

interface ImportResult {
  text: string;
  failed: boolean;
}

async function importFile(file: File): Promise<ImportResult> {
  try {
    const groups = await readBackup(file);
    let text = "";
    const { problem } = await saveLibrary((library) => {
      const next = importGroups(library, groups);
      text = whatWasAdded(library, next);
      return next;
    });
    return { text: problem ?? text, failed: problem !== null };
  } catch (error) {
    return { text: (error as Error).message, failed: true };
  }
}

export function ImportPage() {
  const picker = useRef<HTMLInputElement>(null);
  const [result, setResult] = useState<ImportResult>();
  const done = result?.failed === false;
  const choose = async () => {
    const input = picker.current!;
    const file = input.files?.[0];
    if (file) setResult(await importFile(file));
    // Otherwise choosing the same file again, once mended, does nothing.
    input.value = "";
  };
  return (
    <main class="import-page">
      <h1>Import groups</h1>
      <p role="status" class={result ? (result.failed ? "import-problem" : "") : "quiet"}>
        {result?.text ?? "Choose a file you exported from YouSubs. Its groups are added to the ones you have."}
      </p>
      <input ref={picker} type="file" accept=".json" hidden onChange={() => void choose()} />
      <button type="button" class="pill filled" onClick={() => (done ? location.assign(YOUTUBE) : picker.current!.click())}>
        {done ? "Open YouTube" : "Choose file"}
      </button>
    </main>
  );
}
