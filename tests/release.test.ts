import { afterEach, describe, expect, test, vi } from "vitest";
import { createStore, nextStep, type StoreStatus } from "../scripts/release";

const revision = (state: string, version?: string) => ({
  state,
  distributionChannels: version ? [{ crxVersion: version }] : [],
});
const store = (submitted?: ReturnType<typeof revision>): StoreStatus => ({
  publishedItemRevisionStatus: revision("PUBLISHED", "0.9.0"),
  submittedItemRevisionStatus: submitted,
});

describe("what a push to main does in the store", () => {
  test.each([
    ["a raised version is submitted", "0.10.0", store(), "submit"],
    ["the published version isn't sent again", "0.9.0", store(), "nothing"],
    ["an older version is never sent", "0.8.9", store(), "nothing"],
    ["a version under review isn't sent again", "0.10.0", store(revision("PENDING_REVIEW", "0.10.0")), "nothing"],
    ["a newer version waits for the one under review", "0.11.0", store(revision("PENDING_REVIEW", "0.10.0")), "wait"],
    ["a rejected version isn't sent again", "0.10.0", store(revision("REJECTED", "0.10.0")), "stop"],
    ["a rejection without a version needs a person", "0.10.0", store(revision("REJECTED")), "stop"],
    ["a newer version replaces a rejected one", "0.11.0", store(revision("REJECTED", "0.10.0")), "submit"],
    ["an approved version held back needs a person", "0.11.0", store(revision("STAGED", "0.10.0")), "stop"],
    ["an unknown state needs a person", "0.11.0", store(revision("NEW_STATE", "0.10.0")), "stop"],
    ["a policy warning needs a person", "0.10.0", { ...store(), warned: true }, "stop"],
  ])("%s", (_, version, status, expected) => {
    expect(nextStep(version, status).do).toBe(expected);
  });
});

describe("uploading", () => {
  afterEach(() => vi.unstubAllGlobals());

  const answer = (...answers: object[]) => {
    const fetch = vi.fn(async (_url: string, _init?: RequestInit) => {
      const response = Response.json(answers.shift());
      Object.defineProperty(response, "url", { value: _url });
      return response;
    });
    vi.stubGlobal("fetch", fetch);
    return fetch;
  };

  test("waits until the store has processed the zip", async () => {
    const fetch = answer(
      { uploadState: "IN_PROGRESS" },
      { lastAsyncUploadState: "IN_PROGRESS" },
      { lastAsyncUploadState: "SUCCEEDED" },
    );
    await createStore("token", "me", "item", 0).upload(new Uint8Array([1]));
    expect(fetch.mock.calls.map(([url]) => url)).toEqual([
      "https://chromewebstore.googleapis.com/upload/v2/publishers/me/items/item:upload?uploadType=media",
      "https://chromewebstore.googleapis.com/v2/publishers/me/items/item:fetchStatus",
      "https://chromewebstore.googleapis.com/v2/publishers/me/items/item:fetchStatus",
    ]);
  });

  test("a refused zip is an error", async () => {
    answer({ uploadState: "FAILED" });
    await expect(createStore("token", "me", "item", 0).upload(new Uint8Array([1]))).rejects.toThrow("FAILED");
  });
});
