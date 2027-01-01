import { pageData } from "./subscriptions";

export async function fetchPage(address: string, options?: RequestInit): Promise<unknown> {
  const response = await fetch(address, options);
  if (!response.ok) throw new Error(`YouTube answered ${response.status}`);
  return pageData(await response.text());
}

// Signed out, YouTube answers in the language asked for, and dates can only be read in one.
export const fetchPublicPage = (address: string): Promise<unknown> =>
  fetchPage(address, { credentials: "omit", headers: { "Accept-Language": "en" } });
