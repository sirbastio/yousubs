# Chrome Web Store listing

**Name:** YouSubs: Subscription Manager for YouTube

**Summary:** Organize YouTube subscriptions into groups that feel native to YouTube. A simple subscription manager with no bloat.

**Category:** Entertainment

**Language:** English

**Visibility:** Public, in all regions, free

**Description:** (Google may treat a word used more than five times as keyword spam)

> Organize your YouTube subscriptions into groups, with no bloat.
>
> A simple subscription manager that feels native. Your groups sit in the sidebar like folders, and each opens a feed of just its channels.
>
> What you get:
> - Add channels from their page, a video or a Short
> - Sort many channels at once, with suggestions by topic
> - Hide watched videos and Shorts
> - Find the videos doing better than usual
> - Unsubscribe from many at once
> - Search inside a group
> - See how many videos are new
> - Jump to any group from the toolbar
> - Share a group with a link
> - Sync between computers with Chrome, or back up to a file
>
> Every feature is free, forever. No paid features, no premium, no ads, no tracking, no new account. Open source too.
>
> Not affiliated with YouTube or Google.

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
> - Short descriptions.
> - Channel avatar URLs.
> - Recent videos per channel (ID, title, publish time, views, length, Shorts flag).
> - Last-upload/check timestamps (inactive markers).
> - Per-account subscription refresh status, error text, unsubscribed channel IDs.
> - Per-account recent subscription feed video/channel IDs, live flags, check status, per-group seen video IDs (new-video counts).
> - Per-account Hide watched setting, check status, up to 2,000 watched video IDs, and up to 500 partly watched IDs with % watched (cleared when off).
> - UI state: sidebar groups expanded/collapsed, Show Shorts, Show live.

**Host permission justification:**

> YouSubs runs on www.youtube.com (no server) for its sidebar, Group button, group/shared views, hover previews, YouTube's video menus, navigation and user-confirmed unsubscribes.
>
> On open pages, it reads:
> - Channel/watch/Shorts/browse: channel IDs, names, avatars (incl. collaborators), video IDs/watch %, preview/menu commands.
> - Page config (LOGGED_IN, DATASYNC_ID hashed locally), inline-preview setting, sidebar subscribed channel IDs.
> - Subscription-change request timing.
>
> It fetches:
> - /feed/channels (subscription IDs, names, avatars, descriptions); /feed/subscriptions with groups (video/channel IDs for new-video counts); signed-in.
> - /feed/history (watch history: video IDs/watch %) on open Groups/group pages for progress/hiding watched; signed-in, off via Hide watched.
> - Public /feeds/videos.xml & signed-out /playlist upload/Shorts (videos, lengths, dates) & /channel/*/videos on hover (previews) or Group (topic).
> - Signed-in /playlist uploads/Shorts when ⋯ is pressed (video menu).

**Remote code:** none.

**Privacy policy:** https://github.com/sirbastio/yousubs/blob/main/PRIVACY.md

**Data usage:** tick two boxes.

- Website content: channel names, IDs, pictures and short descriptions, and the IDs, titles, dates, lengths and view counts of videos.
- Web history: the IDs of videos the user has watched or started, and how much of each, read from YouTube's history page unless they turn off Hide watched.

Then tick the three statements below them: no selling, no unrelated use, and no use for credit checks.

**Images:** `static/icons/128.png` for the icon, `tile.png` for the small promo tile (440 × 280), and the numbered screenshots in this folder (1280 × 800).
