import { pageData } from "./subscriptions";

// Signed out, YouTube answers in the language asked for, and dates can only be read in one.
export async function fetchPublicPage(address: string): Promise<unknown> {
  const response = await fetch(address, { credentials: "omit", headers: { "Accept-Language": "en" } });
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return pageData(await response.text());
}
