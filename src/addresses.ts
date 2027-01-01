import type { Destination } from "./bridge";

export const SUBSCRIPTION_CHANGES = "youtubei/v1/subscription/";
export const UNSUBSCRIBE = `${SUBSCRIPTION_CHANGES}unsubscribe`;

export function addressOf(destination: Destination): string {
  switch (destination.kind) {
    case "group":
      return `${SUBSCRIPTIONS}?yousubs=${encodeURIComponent(destination.view)}`;
    case "channel":
      return `/channel/${destination.id}`;
    case "video":
      return `/watch?v=${destination.id}`;
    case "short":
      return `/shorts/${destination.id}`;
  }
}

// Every upload of a channel, the ones that aren't Shorts, and only its Shorts.
export type UploadsList = "UU" | "UULF" | "UUSH";

export const uploadsListId = (channelId: string, list: UploadsList): string => channelId.replace(/^UC/, list);

// The page with every group. Group IDs are eight characters, so none can be this.
export const GROUPS = "groups";

export const YOUTUBE = "https://www.youtube.com";
const SUBSCRIPTIONS = "/feed/subscriptions";
const SHARED = "#yousubs=";

export function viewAt(address: string): string | null {
  const url = new URL(address);
  return url.pathname === SUBSCRIPTIONS ? url.searchParams.get("yousubs") || null : null;
}

export const shareLink = (code: string): string => `${YOUTUBE}${SUBSCRIPTIONS}${SHARED}${code}`;

export function sharedAt(address: string): string | null {
  const { pathname, hash } = new URL(address);
  const shared = pathname === SUBSCRIPTIONS && hash.startsWith(SHARED) && !viewAt(address);
  return shared ? hash.slice(SHARED.length) : null;
}

const isOurs = (address: string): boolean => viewAt(address) !== null || sharedAt(address) !== null;

export const droppedAddress = (opened: string, now: string): string | null =>
  isOurs(opened) && !isOurs(now) && new URL(opened).pathname === new URL(now).pathname ? opened : null;
