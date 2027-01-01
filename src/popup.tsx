import { type ComponentChildren, render } from "preact";
import { useEffect, useState } from "preact/hooks";
import { YOUTUBE, addressOf } from "./addresses";
import type { OpenGroupMessage } from "./bridge";
import { lastAccount } from "./latest";
import { UNGROUPED, channelsIn } from "./library";
import { start, useYouSubs } from "./state";
import { BackupButtons, IMPORT_PAGE, ImportPage } from "./ui/backup";
import { GroupCount } from "./ui/group-count";
import { GroupIcon } from "./ui/group-icon";
import styles from "./ui/styles.css";
import { spaceUsed } from "./wording";

const SYNC_SETTINGS = "chrome://settings/syncSetup";
// A copy loaded from a folder has another ID, which the store doesn't know.
const STORE_PAGE = "https://chromewebstore.google.com/detail/klilmdjnbbkaabpcmaamfmagnmjieocn";
const FEEDBACK = "https://github.com/sirbastio/yousubs/issues/new";

async function openTab(url: string): Promise<void> {
  await chrome.tabs.create({ url });
  window.close();
}

// A YouTube tab that is already in front opens the group itself, so it doesn't have to load again.
async function openGroup(view: string): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const message: OpenGroupMessage = { open: view };
  const opened = tab?.id !== undefined && (await chrome.tabs.sendMessage(tab.id, message).catch(() => false));
  if (opened) window.close();
  else await openTab(YOUTUBE + addressOf({ kind: "group", view }));
}

function useSyncedBytes(): number | null {
  const { library } = useYouSubs();
  const [bytes, setBytes] = useState<number | null>(null);
  useEffect(() => void chrome.storage.sync.getBytesInUse(null).then(setBytes), [library]);
  return bytes;
}

function Sync() {
  const bytes = useSyncedBytes();
  if (bytes === null) return null;
  const { percent, text } = spaceUsed(bytes, chrome.storage.sync.QUOTA_BYTES);
  return (
    <section class="popup-sync">
      <h2>
        Sync <span class="quiet">{text}</span>
      </h2>
      <div class="popup-space" aria-hidden="true">
        <span class={percent >= 90 ? "nearly-full" : ""} style={{ width: `${Math.max(percent, 1)}%` }} />
      </div>
      <p class="quiet">Your groups are on every computer where Chrome sync is on.</p>
      <button type="button" class="text-button strong" onClick={() => void openTab(SYNC_SETTINGS)}>
        Check Chrome sync
      </button>
    </section>
  );
}

function Popup() {
  const { library, latest, refreshes } = useYouSubs();
  const row = (view: string, name: string, children: ComponentChildren) => (
    <li key={view}>
      <button type="button" class="side-link" onClick={() => void openGroup(view)}>
        {children}
        <span class="side-name" title={name}>
          {name}
        </span>
        <GroupCount library={library} view={view} latest={latest[lastAccount(refreshes)]} />
      </button>
    </li>
  );
  return (
    <main class="popup">
      <h1>
        <img src="icons/48.png" alt="" /> YouSubs
      </h1>
      {library.groups.length === 0 && (
        <p class="quiet popup-start">Make your first group under Subscriptions in YouTube's sidebar.</p>
      )}
      {library.groups.length > 0 || channelsIn(library, UNGROUPED).length > 0 ? (
        <ul class="popup-groups" aria-label="Groups">
          {library.groups.map(({ id, name, icon }) => row(id, name, <GroupIcon icon={icon} />))}
          {row(UNGROUPED, "Ungrouped", <GroupIcon />)}
        </ul>
      ) : (
        <button type="button" class="pill filled popup-open" onClick={() => void openTab(YOUTUBE)}>
          Open YouTube
        </button>
      )}
      <Sync />
      <footer class="popup-links">
        <BackupButtons openTab={(url) => void openTab(url)} />
        <button type="button" class="text-button" onClick={() => void openTab(`${STORE_PAGE}/reviews`)}>
          Leave a review
        </button>
        <button type="button" class="text-button" onClick={() => void openTab(FEEDBACK)}>
          Send feedback
        </button>
      </footer>
    </main>
  );
}

async function run(): Promise<void> {
  document.documentElement.toggleAttribute("dark", matchMedia("(prefers-color-scheme: dark)").matches);
  await start();
  const host = document.createElement("div");
  const root = host.attachShadow({ mode: "open" });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [sheet];
  document.body.append(host);
  render(location.hash === IMPORT_PAGE ? <ImportPage /> : <Popup />, root);
}

void run();
