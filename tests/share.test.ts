import { deflateRawSync, inflateRawSync } from "node:zlib";
import { describe, expect, test, vi } from "vitest";
import { type SharedGroup, decodeGroup, encodeGroup } from "../src/share";

const mkbhd = { id: "UCBJycsmduvYEL83R_U4JriQ", name: "Marques Brownlee" };
const kurzgesagt = { id: "UCsXVk37bltHxD1rDPwtNM8Q", name: "Kurzgesagt – In a Nutshell 🦆" };
const science: SharedGroup = { name: "Science & “más”", icon: "science", channels: [mkbhd, kurzgesagt] };

const ids = (...channels: { id: string }[]) => channels.map(({ id }) => id.slice(2)).join("");
const pack = (text: string | Uint8Array) => `1.${deflateRawSync(text).toString("base64url")}`;
const open = (...data: unknown[]) => decodeGroup(pack(JSON.stringify(data)));
const many = (count: number) =>
  Array.from({ length: count }, (_, i) => ({ id: `UC${String(i).padStart(22, "0")}`, name: `Channel ${i}` }));

describe("a link", () => {
  test("carries a group's name, icon and channels", async () => {
    expect(await decodeGroup(await encodeGroup(science))).toEqual(science);
    const plain = { name: "Plain", channels: [mkbhd] };
    expect(await decodeGroup(await encodeGroup(plain))).toStrictEqual(plain);
  });

  test("carries nothing else", async () => {
    const saved = { ...mkbhd, subscribedBy: ["a1b2c3d4"], groupIds: ["g1", "other"] };
    const code = await encodeGroup({ ...{ id: "g1" }, name: "Tech", channels: [saved] });
    const carried = inflateRawSync(Buffer.from(code.slice(2), "base64url")).toString();
    expect(JSON.parse(carried)).toEqual(["Tech", "", "BJycsmduvYEL83R_U4JriQ", "Marques Brownlee"]);
  });

  test("is made of characters that survive in an address, and is short", async () => {
    const code = await encodeGroup(science);
    expect(code).toMatch(/^1\.[\w-]+$/);
    expect(code.length).toBeLessThan(200);
  });

  test("works for the largest group that storage can hold", async () => {
    const group = { name: "Everything", channels: many(2000) };
    expect((await decodeGroup(await encodeGroup(group)))?.channels).toHaveLength(2000);
  });

  test("still works when a channel's name is too long", async () => {
    const code = await encodeGroup({ name: "Tech", channels: [{ ...mkbhd, name: `${"x".repeat(99)}😀` }] });
    expect((await decodeGroup(code))?.channels[0]?.name).toBe("x".repeat(99));
  });
});

describe("a link that doesn't work", () => {
  const good = pack(JSON.stringify(["Tech", "", ids(mkbhd), mkbhd.name]));

  test.each([
    ["empty", ""],
    ["no version", good.slice(2)],
    ["another version", `2.${good.slice(2)}`],
    ["not base64", "1.%F0%9F"],
    ["not compressed", `1.${Buffer.from("hello").toString("base64url")}`],
    ["cut short", good.slice(0, -8)],
    ["something added", `${good}AAAA`],
    ["not JSON", pack("hello")],
    ["not UTF-8", pack(new Uint8Array([0x22, 0xff, 0x22]))],
    ["not a list", pack('{"0":"Tech"}')],
    ["nothing in the list", pack("[]")],
    ["too long", `1.${"A".repeat(200_000)}`],
    ["too big once unpacked", pack(JSON.stringify(["Tech", " ".repeat(200_000), ids(mkbhd), mkbhd.name]))],
  ])("%s", async (_, code) => {
    expect(await decodeGroup(code)).toBeNull();
  });

  test("the same link without a fault does work", async () => {
    expect(await decodeGroup(good)).toEqual({ name: "Tech", channels: [mkbhd] });
  });

  test("a bomb is given up on before it is unpacked", async () => {
    const bomb = pack(new Uint8Array(70_000_000));
    expect(bomb.length).toBeLessThan(102_400);
    let unpacked = 0;
    const count = new TransformStream<Uint8Array, Uint8Array>({
      transform(piece, controller) {
        unpacked += piece.byteLength;
        controller.enqueue(piece);
      },
    });
    const { writable, readable } = new DecompressionStream("deflate-raw");
    vi.stubGlobal("DecompressionStream", function () {
      return { writable, readable: readable.pipeThrough(count) };
    });
    expect(await decodeGroup(bomb)).toBeNull();
    vi.unstubAllGlobals();
    expect(unpacked).toBeLessThan(5_000_000);
    expect(unpacked).toBeGreaterThan(102_400);
  });

  test.each([
    ["no group name", ["", "", ids(mkbhd), "A"]],
    ["a group name nobody can see", ["\u200b\u202e ", "", ids(mkbhd), "A"]],
    ["a group name that is too long", ["x".repeat(51), "", ids(mkbhd), "A"]],
    ["a group name that isn't text", [{ toString: "x" }, "", ids(mkbhd), "A"]],
    ["no channels", ["Tech", "", ""]],
    ["IDs that aren't text", ["Tech", "", [ids(mkbhd)], "A"]],
    ["an ID that is too short", ["Tech", "", ids(mkbhd).slice(1), "A"]],
    ["an ID with other characters", ["Tech", "", `../${ids(mkbhd).slice(3)}`, "A"]],
    ["an ID followed by a new line", ["Tech", "", `${ids(mkbhd)}\n`, "A"]],
    ["fewer names than IDs", ["Tech", "", ids(mkbhd, kurzgesagt), "A"]],
    ["more names than IDs", ["Tech", "", ids(mkbhd), "A", "B"]],
    ["a channel without a name", ["Tech", "", ids(mkbhd, kurzgesagt), "A", " "]],
    ["a channel name that isn't text", ["Tech", "", ids(mkbhd), 7]],
    ["a channel name that is too long", ["Tech", "", ids(mkbhd), "x".repeat(101)]],
    ["too many channels", ["Tech", "", ids(...many(2001)), ...many(2001).map(() => "A")]],
  ])("%s", async (_, data) => {
    expect(await open(...data)).toBeNull();
  });
});

describe("a link that somebody tampered with", () => {
  test("loses characters that hide or reorder text", async () => {
    const group = await open("Te\u202ech\u0000\n", "", ids(mkbhd), "\u2066Mar\u202dques\u2069\u001b\ud800");
    expect(group).toEqual({ name: "Tech", channels: [{ id: mkbhd.id, name: "Marques" }] });
  });

  test("keeps the first of a channel listed twice", async () => {
    const group = await open("Tech", "", ids(mkbhd, mkbhd, kurzgesagt), "First", "Second", "Other");
    expect(group?.channels.map(({ name }) => name)).toEqual(["First", "Other"]);
  });

  test.each(["nonsense", "__proto__", "constructor", 7, null, { icon: "science" }])(
    "gets a folder instead of the icon %s",
    async (icon) => {
      expect(await open("Tech", icon, ids(mkbhd), "A")).toStrictEqual({
        name: "Tech",
        channels: [{ id: mkbhd.id, name: "A" }],
      });
    },
  );

  test("keeps HTML as plain text", async () => {
    const name = "<img src=x onerror=alert(1)>";
    expect((await open(name, "", ids(mkbhd), name))?.name).toBe(name);
  });
});
