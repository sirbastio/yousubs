# Chrome Web Store listing

**Name:** YouSubs

**Summary:** Sort YouTube channels into your own groups and browse each group's latest videos, inside YouTube.

**Category:** Entertainment

**Language:** English

**Visibility:** Public, in all regions, free

**Description:**

> Group your YouTube subscriptions right in YouTube's sidebar.
>
> Add channels from any channel page, video, or Short, then open a group to browse its latest videos and Shorts in one place. Search inside a group, hide watched videos, share a group with a link, and keep your groups synced across Chrome.
>
> Free and open source, with no extra account or server. YouSubs is not affiliated with YouTube or Google.

**Single purpose:** Organize YouTube subscriptions and channels into custom groups and view their video feeds directly on YouTube.

**Storage justification:**

> YouSubs has no server and uses chrome.storage for groups, settings, and caches.
>
> chrome.storage.sync (synced by Google when Chrome sync is on) saves:
> - Groups: IDs, names, order, optional icon names.
> - Grouped channels: IDs, names, memberships, 8-char SHA-256 YouTube account ID hashes (never raw IDs).
>
> chrome.storage.local (on-device only) saves:
> - Subscriptions in no group: same details.
> - Channel avatar URLs.
> - Recent videos per channel (ID, title, publish time, views, length, Shorts flag).
> - Last-upload and check timestamps (for inactive markers).
> - Per-account subscription refresh status, error text, unsubscribed channel IDs.
> - Per-account recent subscription feed video/channel IDs, check status, per-group seen video IDs (for new-video dots).
> - Per-account Hide watched setting, check status, up to 2,000 watched video IDs, and up to 500 partly watched IDs with % watched (cleared when off).
> - UI state: sidebar groups expanded/collapsed, Show Shorts.

**Host permission justification:**

> YouSubs runs on www.youtube.com (no server) for its sidebar, Add to group, group/shared views, hover previews, navigation, and user-confirmed unsubscribes.
>
> On open pages, it reads:
> - Channel/watch/Shorts/browse: channel IDs, names, avatars (incl. collaborators), video IDs/watch %, preview titles/endpoints.
> - Page config (LOGGED_IN, DATASYNC_ID hashed locally), inline-preview setting, sidebar subscribed channel IDs.
> - Subscription-change resource timing (refresh subscriptions, confirm unsubscribes).
>
> It fetches:
> - /feed/channels (subscription IDs, names, avatars); /feed/subscriptions with groups (recent video/channel IDs for new-video dots); signed-in default.
> - /feed/history (watch history: video IDs/watch %, 90%+ & partly) on open group Videos tabs for progress/hiding watched; signed-in default, off via Hide watched.
> - Public /feeds/videos.xml & signed-out /playlist upload/Shorts (videos, lengths, upload dates) & /channel/*/videos on hover (animated thumbnails).

**Remote code:** none.

**Privacy policy:** https://github.com/sirbastio/yousubs/blob/main/PRIVACY.md

**Data usage:** tick two boxes.

- Website content: channel names, IDs and pictures, and the IDs, titles, dates, lengths and view counts of videos.
- Web history: the IDs of videos the user has watched or started, and how much of each, read from YouTube's history page unless they turn off Hide watched.

Then tick the three statements below them: no selling, no unrelated use, and no use for credit checks.

**Images:** `static/icons/128.png` for the icon, and the numbered screenshots in this folder (1280 × 800).
