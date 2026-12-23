import { describe, expect, test } from "vitest";
import { type SubscriptionPage, readSubscriptions } from "../src/subscription-list";

const channel = (n: number) => ({ id: `UC${n}`, name: `Channel ${n}`, avatar: null });
const channels = (count: number) => Array.from({ length: count }, (_, i) => channel(i));
const page = (count: number, more = false, sidebar: string[] = []): SubscriptionPage => ({
  signedIn: true,
  account: "123||",
  rows: count,
  channels: channels(count),
  more,
  sidebar,
});

function showing(...pages: SubscriptionPage[]) {
  let shown = 0;
  const leaving = new AbortController();
  const progress: number[] = [];
  return {
    progress,
    leave: () => leaving.abort(),
    looks: () => shown,
    result: readSubscriptions({
      look: () => pages[Math.min(shown, pages.length - 1)]!,
      loadMore: () => void shown++,
      pause: async () => {},
      onProgress: (count) => progress.push(count),
      signal: leaving.signal,
    }),
  };
}

describe("reading the subscriptions page", () => {
  test("keeps loading until YouTube has no more to show", async () => {
    const { result, progress } = showing(page(0, true), page(100, true), page(180, true), page(250));
    expect(await result).toMatchObject({ status: "read", complete: true });
    expect((await result).channels).toHaveLength(250);
    expect(progress.at(-1)).toBe(250);
  });

  test("waits for a slow first page and slow next pages", async () => {
    const slow = (looks: number, ...shown: SubscriptionPage[]) => shown.flatMap((p) => Array(looks).fill(p));
    const { result } = showing(...slow(15, page(0), page(100, true), page(180, true)), page(250));
    expect((await result).channels).toHaveLength(250);
  });

  test("stops looking as soon as the user leaves", async () => {
    const { result, leave, looks } = showing(page(100, true));
    leave();
    expect(await result).toMatchObject({ status: "left", channels: [], complete: false });
    expect(looks()).toBeLessThanOrEqual(1);
  });

  test("a list that stops loading while more is promised is incomplete", async () => {
    expect(await showing(page(100, true)).result).toMatchObject({ status: "read", complete: false });
  });

  test("a list of exactly 200 may be cut off by YouTube, so it is incomplete", async () => {
    expect(await showing(page(200)).result).toMatchObject({ status: "read", complete: false });
    expect(await showing(page(199)).result).toMatchObject({ status: "read", complete: true });
  });

  test("a list missing a subscription the sidebar shows is incomplete", async () => {
    expect(await showing(page(5, false, ["UC1", "UC99"])).result).toMatchObject({ complete: false });
    expect(await showing(page(5, false, ["UC1", "UC4"])).result).toMatchObject({ complete: true });
  });

  test("a row that can't be read makes the list incomplete", async () => {
    const unreadable = { ...page(200), channels: channels(199) };
    expect(await showing(unreadable).result).toMatchObject({ status: "read", complete: false });
    expect(await showing({ ...page(50), channels: channels(49) }).result).toMatchObject({ complete: false });
  });

  test("a list whose account is unknown is incomplete", async () => {
    expect(await showing({ ...page(5), account: null }).result).toMatchObject({ status: "read", complete: false });
  });

  test("an empty page is reported as empty, never as everything unsubscribed", async () => {
    expect(await showing(page(0)).result).toMatchObject({ status: "empty", complete: false });
  });

  test("signed out", async () => {
    const signedOut = { ...page(0), signedIn: false };
    const { result, looks } = showing(signedOut);
    expect(await result).toMatchObject({ status: "signed-out", complete: false });
    expect(looks()).toBe(0);
  });
});
