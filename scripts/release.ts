import { createSign } from "node:crypto";
import { readFileSync } from "node:fs";
import { setTimeout as wait } from "node:timers/promises";

const STORE = "https://chromewebstore.googleapis.com";
const SCOPE = "https://www.googleapis.com/auth/chromewebstore";

interface Revision {
  state?: string;
  distributionChannels?: { crxVersion?: string }[];
}

export interface StoreStatus {
  publishedItemRevisionStatus?: Revision;
  submittedItemRevisionStatus?: Revision;
  lastAsyncUploadState?: string;
  takenDown?: boolean;
  warned?: boolean;
}

export type Step = { do: "submit" | "wait" | "nothing" | "stop"; because: string };

function isNewer(version: string, than: string) {
  const [a, b] = [version, than].map((text) => text.split(".").map(Number)) as [number[], number[]];
  for (let part = 0; part < Math.max(a.length, b.length); part++) {
    const difference = (a[part] ?? 0) - (b[part] ?? 0);
    if (difference) return difference > 0;
  }
  return false;
}

const versionOf = (revision?: Revision) => revision?.distributionChannels?.[0]?.crxVersion;

export function nextStep(version: string, store: StoreStatus): Step {
  if (store.takenDown || store.warned)
    return { do: "stop", because: "Google has flagged YouSubs for a policy problem. See the developer dashboard." };

  const published = versionOf(store.publishedItemRevisionStatus);
  if (published && !isNewer(version, published))
    return { do: "nothing", because: `${published} is already in the store. Raise the version to release.` };

  const submission = store.submittedItemRevisionStatus;
  if (!submission) return { do: "submit", because: `${version} is newer than the store's ${published ?? "nothing"}.` };

  const submitted = versionOf(submission);
  const isSame = submitted !== undefined && !isNewer(version, submitted);
  switch (submission.state) {
    case "PENDING_REVIEW":
      return isSame
        ? { do: "nothing", because: `${submitted} is waiting for Google's review.` }
        : { do: "wait", because: `Google is still reviewing ${submitted ?? "an earlier version"}. ${version} goes in after that.` };
    case "STAGED":
      return { do: "stop", because: `${submitted ?? "A version"} is approved but not published. Publish it in the dashboard.` };
    case "REJECTED":
    case "CANCELLED":
      if (submitted === undefined || isSame)
        return {
          do: "stop",
          because: `${submitted ?? "The last version"} was ${submission.state.toLowerCase()}. See the dashboard, then raise the version or submit there.`,
        };
      return { do: "submit", because: `${version} replaces ${submitted}, which was ${submission.state.toLowerCase()}.` };
    default:
      return { do: "stop", because: `The store gave a state YouSubs doesn't know: ${submission.state}.` };
  }
}

async function readJson(response: Response) {
  const text = await response.text();
  if (!response.ok) throw new Error(`${new URL(response.url).pathname} answered ${response.status}: ${text}`);
  return JSON.parse(text);
}

async function signIn(key: { client_email: string; private_key: string }) {
  const now = Math.floor(Date.now() / 1000);
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const audience = "https://oauth2.googleapis.com/token";
  const claim = { iss: key.client_email, scope: SCOPE, aud: audience, iat: now, exp: now + 3600 };
  const unsigned = `${encode({ alg: "RS256", typ: "JWT" })}.${encode(claim)}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(key.private_key, "base64url");
  const body = new URLSearchParams({
    grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
    assertion: `${unsigned}.${signature}`,
  });
  const { access_token } = await readJson(await fetch(audience, { method: "POST", body }));
  return access_token as string;
}

export function createStore(token: string, publisher: string, item: string, pause = 5000) {
  const name = `v2/publishers/${publisher}/items/${item}`;
  const ask = async (path: string, init: RequestInit = {}) =>
    readJson(await fetch(`${STORE}/${path}`, { ...init, headers: { ...init.headers, authorization: `Bearer ${token}` } }));
  const status = (): Promise<StoreStatus> => ask(`${name}:fetchStatus`);

  return {
    status,
    async upload(archive: Uint8Array<ArrayBuffer>) {
      const headers = { "content-type": "application/zip" };
      let { uploadState } = await ask(`upload/${name}:upload?uploadType=media`, { method: "POST", headers, body: archive });
      for (let tries = 0; uploadState === "IN_PROGRESS" && tries < 60; tries++) {
        await wait(pause);
        uploadState = (await status()).lastAsyncUploadState;
      }
      if (uploadState !== "SUCCEEDED") throw new Error(`The store didn't accept the zip: ${uploadState}`);
    },
    submit: () =>
      ask(`${name}:publish`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ publishType: "DEFAULT_PUBLISH" }),
      }),
  };
}

function setting(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing`);
  return value;
}

if (import.meta.main) {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const token = await signIn(JSON.parse(setting("CWS_SERVICE_ACCOUNT_KEY")));
  const store = createStore(token, setting("CWS_PUBLISHER_ID"), setting("CWS_ITEM_ID"));
  const step = nextStep(version, await store.status());
  console.log(`${step.do}: ${step.because}`);
  if (step.do === "stop") process.exitCode = 1;
  if (step.do === "submit") {
    await store.upload(readFileSync(`release/yousubs-${version}.zip`));
    const { state, warningInfo } = await store.submit();
    console.log(`Submitted ${version}: ${state}`);
    if (warningInfo) console.log(`::warning::${JSON.stringify(warningInfo)}`);
  }
}
