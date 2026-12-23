import type { PageChannel } from "./youtube-data";

export interface SubscriptionPage {
  signedIn: boolean;
  account: string | null;
  rows: number;
  channels: PageChannel[];
  more: boolean;
  sidebar: string[];
}

export interface SubscriptionList {
  status: "read" | "empty" | "signed-out" | "left";
  account: string | null;
  channels: PageChannel[];
  complete: boolean;
}

interface Reader {
  look(): SubscriptionPage;
  loadMore(): void;
  pause(): Promise<void>;
  onProgress(count: number): void;
  signal: AbortSignal;
}

const YOUTUBE_PAGE_LIMIT = 200;
const SETTLED_LOOKS = 3;
const PATIENT_LOOKS = 20;

export async function readSubscriptions({ look, loadMore, pause, onProgress, signal }: Reader): Promise<SubscriptionList> {
  let page = look();
  let unchangedLooks = 0;
  while (page.signedIn && unchangedLooks < (page.more || page.channels.length === 0 ? PATIENT_LOOKS : SETTLED_LOOKS)) {
    loadMore();
    await pause();
    if (signal.aborted) return { status: "left", account: null, channels: [], complete: false };
    const next = look();
    unchangedLooks = next.channels.length === page.channels.length ? unchangedLooks + 1 : 0;
    page = next;
    onProgress(page.channels.length);
  }
  if (!page.signedIn) return { status: "signed-out", account: null, channels: [], complete: false };
  if (page.channels.length === 0) return { status: "empty", account: null, channels: [], complete: false };
  const listed = new Set(page.channels.map((channel) => channel.id));
  const complete =
    page.account !== null &&
    !page.more &&
    page.rows !== YOUTUBE_PAGE_LIMIT &&
    page.rows === page.channels.length &&
    page.sidebar.every((id) => listed.has(id));
  return { status: "read", account: page.account, channels: page.channels, complete };
}
