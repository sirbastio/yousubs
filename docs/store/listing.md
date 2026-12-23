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

> YouSubs has no server and uses chrome.storage for groups, settings, and local caches.
>
> chrome.storage.sync (synced across your devices by Google when Chrome sync is on) saves:
> - Groups: IDs, names, order, and optional icon names.
> - Channels: IDs, names, group memberships, and 8-char SHA-256 hashes of YouTube's account ID (never raw IDs).
>
> chrome.storage.local (on-device only) saves:
> - Channel avatar URLs.
> - Recent videos per channel (ID, title, publish time, views, Shorts flag).
> - Last-upload timestamps and check times (for inactive markers).
> - Per-account subscription refresh status, error text, and unsubscribed channel IDs.
> - Per-account recent subscription feed video/channel IDs, check status, and per-group seen video IDs (for new-video dots).
> - Per-account Hide watched setting, check status, and up to 2,000 watched video IDs (cleared when off).
> - UI state: sidebar groups expanded/collapsed and Show Shorts.

**Host permission justification:**

> YouSubs runs on www.youtube.com (no server) to add its sidebar, Add to group buttons, and group/shared views, navigate, and run user-confirmed unsubscribes.
>
> On open pages, it reads:
> - Channel, watch, and Shorts data: channel IDs, names, avatars (including collaborators).
> - Page config (LOGGED_IN, DATASYNC_ID hashed locally) and sidebar subscribed channel IDs.
> - Resource timing entries for subscription changes to refresh subscriptions and confirm unsubscribes.
>
> It fetches on www.youtube.com:
> - /feed/channels (subscriptions: IDs, names, avatars) and, when groups exist, /feed/subscriptions (recent video/channel IDs for new-video dots); on by default when signed in.
> - /feed/history (watch history: video IDs 90%+ watched) while a group's Videos tab is open to hide watched videos; on by default when signed in, off via Hide watched.
> - Public /feeds/videos.xml feeds and signed-out /playlist upload/Shorts pages for videos and upload dates.

**Remote code:** none.

**Privacy policy:** https://github.com/sirbastio/yousubs/blob/main/PRIVACY.md

**Data usage:** tick two boxes.

- Website content: channel names, IDs and pictures, and the IDs, titles, dates and view counts of videos.
- Web history: the IDs of videos the user has watched, read from YouTube's history page unless they turn off Hide watched.

Then tick the three statements below them: no selling, no unrelated use, and no use for credit checks.

**Images:** `static/icons/128.png` for the icon, and the numbered screenshots in this folder (1280 × 800).
