import { lastAccount, newVideosIn } from "./latest";
import { currentState, onChange, start } from "./state";
import { newCount } from "./wording";

function showTotal(): void {
  const { library, latest, refreshes, showLive } = currentState();
  const groupIds = library.groups.map(({ id }) => id);
  const total = newVideosIn(latest[lastAccount(refreshes)], library, groupIds, showLive);
  void chrome.action.setBadgeText({ text: total.count > 0 ? newCount(total) : "" });
}

async function run(): Promise<void> {
  void chrome.action.setBadgeBackgroundColor({ color: "#065fd4" });
  void chrome.action.setBadgeTextColor({ color: "#fff" });
  await start();
  onChange(showTotal);
  showTotal();
}

// Chrome forgets the badge when it closes, and starts this worker again only if something listens for that.
chrome.runtime.onStartup.addListener(() => {});
void run();
