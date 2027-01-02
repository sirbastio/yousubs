# Privacy

YouSubs has no server, analytics or ads. Its developer never receives any of your data.

**What it stores**

- Your groups, and the names and IDs of the channels in them. For channels you subscribe to it also keeps a short code for the YouTube account they came from, made from the account's ID by one-way scrambling (SHA-256, cut to 8 characters). That stops YouSubs mixing up two accounts. This is kept in Chrome's sync storage. If Chrome sync is on, Google copies it between your own devices.
- The same details of the channels you subscribe to that are in no group. These are kept only on this computer. Versions up to 0.2.0 kept them in Chrome's sync storage too.
- The web addresses of those channels' pictures, when YouSubs last checked your subscriptions and whether that worked, any channels it still has to ask you about, whether the Groups list in the sidebar is open, whether Shorts and live videos are shown, and, if you've opened a list of channels, when each channel last uploaded (deleted when the channel leaves YouSubs). These are kept only on this computer.
- The short descriptions YouTube's subscriptions page may show for the channels in YouSubs that you subscribe to (up to 200 characters each), to suggest groups for them and for channels like them. Deleted when the channel leaves YouSubs. These are kept only on this computer.
- The latest videos of the channels in groups you've opened or scrolled to on the Groups page, and of ungrouped channels YouSubs read when you pressed Suggest groups (up to 30 each: ID, title, date, length, view count and whether it's a Short), to show when YouTube's feeds fail, to show lengths at once and to suggest groups. Deleted when the channel leaves YouSubs. These are kept only on this computer.
- For the numbers that count new videos: the video and channel IDs from your YouTube Subscriptions page as last read, which of those videos were live or upcoming, and the IDs of the newest videos when you last opened each group. These are kept only on this computer.
- Unless you turn off Hide watched: the IDs of up to 2,000 videos you've watched, the IDs of up to 500 you've started with how much of each you watched, when YouSubs last read your history and whether that worked, under the short code for your YouTube account. No titles, and not when you watched. This is kept only on this computer, and turning the switch off deletes it.

**What it reads**

- The channel shown on the YouTube page you're on, so the button knows what to add, and its description on its own page, to suggest a group.
- Which YouTube account is signed in, whenever you open a YouTube page.
- Your YouTube subscriptions page and the subscriptions in YouTube's sidebar. YouSubs reads these by itself when you open YouTube or come back to it (at most once a minute), every ten minutes or so while you browse it, and just after you subscribe or unsubscribe there. To notice that, it looks at the addresses of the requests the YouTube page makes, not their contents. When you press Unsubscribe there, it also sees which channel that is for, to take it out of Ungrouped. If YouTube only sends part of a long list, YouSubs asks for the rest at most about once an hour and after you subscribe or unsubscribe. For that, the page is sorted A-Z for a moment and then put back in your order.
- The latest videos on your YouTube Subscriptions page, to count each group's new videos. YouSubs reads it when you open YouTube, come back to it or browse it, at most every ten minutes, and only if you're signed in and have a group.
- Your YouTube history page, if you're signed in, so that groups leave out videos you've watched and show a red bar on ones you've started. YouSubs reads it when you open a group's videos or the Groups page, or come back to them, at most once a minute. Hide watched is on to begin with. Turn it off on a group's page and YouSubs stops reading your history.
- The lengths, red bars and card colours on the Subscriptions page YouTube loads underneath a group or the Groups page, while it is open. Red bars from it are not kept.
- YouTube's public video feeds for the channels in a group or in Ungrouped, when you open its Videos or Channels tab or scroll to the group on the Groups page, for ungrouped channels when you press Suggest groups. When a feed fails, YouSubs reads that channel's public playlists of videos and Shorts instead, without your YouTube sign-in. It also reads them once for the lengths of videos it doesn't know yet.
- A channel's public page of videos, without your YouTube sign-in, when you press Group on a channel in no group and what YouSubs knows doesn't show what it's about. YouSubs reads its description, tags and video titles from it, and doesn't keep them.
- The names, descriptions, tags and video titles above, to guess what each channel is about. This happens in your browser. The guesses are not saved or sent anywhere.
- A channel's public page of videos, without your YouTube sign-in, when you hold the mouse over one of its older videos, for the moving picture and the card's colours.
- YouTube's own menu for a video, when you press ⋯ on it. If the Subscriptions page underneath doesn't have it, YouSubs reads the channel's playlist of videos or Shorts with your YouTube sign-in, because the menu depends on your account. Nothing from it is saved.
- A shared group's link, when you open one. YouSubs saves nothing from it unless you press Add group. The group is then kept with your others.

If you choose Export groups, YouSubs makes a file on your computer with the names, icons and IDs of your groups and the names and IDs of the channels in them. It says nothing about your YouTube account, which channels you subscribe to or what you've watched. The file goes nowhere unless you send it yourself. If you choose Import groups, YouSubs reads the file you pick on your computer and keeps its groups with your others.

If you choose Copy link, YouSubs puts a link on your clipboard that contains the group's name, icon and channels. It doesn't say which channels you subscribe to, or anything about your account. Anyone who has the link can read what's in it. That part of the link isn't sent when the page is requested, but YouTube's own page can see the address while it's open.

When you hold the mouse over a recent video, YouSubs has YouTube's own preview player play it, with the command YouTube made for that. YouTube then learns about it as it does on its own pages. If you turned off Inline playback in YouTube's settings, nothing plays.

When you press ⋯ on a video, YouTube's own menu opens. What you choose there, such as Save to Watch later, is between you and YouTube, as on its own pages.

YouSubs itself changes one thing in your YouTube account, and only when you ask: if you press Unsubscribe in Ungrouped and confirm, it has YouTube's page unsubscribe you from that channel, or from all the channels you ticked.

It only runs on `www.youtube.com`, and only makes requests to YouTube and its image servers.

**Deleting your data**

Uninstall YouSubs. Chrome then deletes what it kept on that computer. If you use Chrome sync, Google may keep a synced copy. To delete that too, choose Delete data at [chrome.google.com/sync](https://chrome.google.com/sync), which clears everything Chrome has synced, not only YouSubs.

Questions: [open an issue](https://github.com/sirbastio/yousubs/issues).
