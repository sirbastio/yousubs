import { type ChannelRef, MAX_GROUP_NAME, VISIBLE } from "./library";
import { isFolder } from "./ui/group-icon";

export interface SharedGroup {
  name: string;
  icon?: string;
  channels: ChannelRef[];
}

const VERSION = "1.";
const FORMAT = "deflate-raw";
// All of Chrome's sync storage, so no real group is bigger.
const MAX_SIZE = 102_400;
const MAX_CHANNELS = 2000;
export const MAX_CHANNEL_NAME = 100;
const PIECE = 1024;
const IDS = /^(?:[\w-]{22})+$/;
const UNSAFE = /[\p{Cc}\p{Cs}\u2028\u2029\u202a-\u202e\u2066-\u2069]/gu;

export async function encodeGroup({ name, icon, channels }: SharedGroup): Promise<string> {
  const ids = channels.map(({ id }) => id.slice(2)).join("");
  const names = channels.map((channel) => channel.name.slice(0, MAX_CHANNEL_NAME));
  const json = new Blob([JSON.stringify([name, icon ?? "", ids, ...names])]);
  const packed = await new Response(json.stream().pipeThrough(new CompressionStream(FORMAT))).arrayBuffer();
  const text = Array.from(new Uint8Array(packed), (byte) => String.fromCharCode(byte)).join("");
  return VERSION + btoa(text).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export async function decodeGroup(code: string): Promise<SharedGroup | null> {
  if (!code.startsWith(VERSION) || code.length > MAX_SIZE) return null;
  try {
    const text = atob(code.slice(VERSION.length).replaceAll("-", "+").replaceAll("_", "/"));
    return readGroup(JSON.parse(await unpack(Uint8Array.from(text, (character) => character.charCodeAt(0)))));
  } catch {
    return null;
  }
}

// A small link can unpack to gigabytes. Going piece by piece stops soon after the limit.
async function unpack(packed: Uint8Array<ArrayBuffer>): Promise<string> {
  const pieces = new ReadableStream<BufferSource>({
    start(controller) {
      for (let at = 0; at < packed.length; at += PIECE) controller.enqueue(packed.subarray(at, at + PIECE));
      controller.close();
    },
  });
  let size = 0;
  const limit = new TransformStream<BufferSource, BufferSource>({
    transform(piece, controller) {
      size += piece.byteLength;
      if (size > MAX_SIZE) throw new Error("Too big");
      controller.enqueue(piece);
    },
  });
  const unpacked = pieces.pipeThrough(new DecompressionStream(FORMAT)).pipeThrough(limit);
  const decoder = new TextDecoder("utf-8", { fatal: true });
  return decoder.decode(await new Response(unpacked as ReadableStream<Uint8Array<ArrayBuffer>>).arrayBuffer());
}

export function readName(value: unknown, longest: number): string | null {
  if (typeof value !== "string" || value.length > longest) return null;
  const name = value.replace(UNSAFE, "").trim();
  return VISIBLE.test(name) ? name : null;
}

function readGroup(data: unknown): SharedGroup | null {
  if (!Array.isArray(data)) return null;
  const [savedName, savedIcon, savedIds, ...savedNames] = data as unknown[];
  const name = readName(savedName, MAX_GROUP_NAME);
  if (!name || typeof savedIds !== "string" || !IDS.test(savedIds)) return null;
  const ids = savedIds.match(/.{22}/g)!;
  if (ids.length > MAX_CHANNELS || ids.length !== savedNames.length) return null;
  const channels = new Map<string, ChannelRef>();
  for (const [index, end] of ids.entries()) {
    const id = `UC${end}`;
    const channelName = readName(savedNames[index], MAX_CHANNEL_NAME);
    if (!channelName) return null;
    if (!channels.has(id)) channels.set(id, { id, name: channelName });
  }
  const icon = typeof savedIcon === "string" && !isFolder(savedIcon) ? savedIcon : undefined;
  return { name, ...(icon && { icon }), channels: [...channels.values()] };
}
