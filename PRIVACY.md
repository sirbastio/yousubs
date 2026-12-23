# Privacy

YouSubs has no server, analytics or ads. Its developer never receives any of your data.

**What it stores**

- Your groups, and the names and IDs of the channels in YouSubs. For channels you subscribe to it also keeps a short code for the YouTube account they came from, made from the account's ID by one-way scrambling (SHA-256, cut to 8 characters). That stops YouSubs mixing up two accounts. This is kept in Chrome's sync storage. If Chrome sync is on, Google copies it between your own devices.
- The web addresses of those channels' pictures, when YouSubs last checked your subscriptions and whether that worked, any channels it still has to ask you about, and whether the Groups list in the sidebar is open. These are kept only on this computer.

**What it reads**

- The channel shown on the YouTube page you're on, so the button knows what to add.
- Which YouTube account is signed in, whenever you open a YouTube page.
- Your YouTube subscriptions page and the subscriptions in YouTube's sidebar. YouSubs reads these by itself when you open YouTube or come back to it (at most once a minute), every ten minutes or so while you browse it, and just after you subscribe or unsubscribe there. To notice that, it looks at the addresses of the requests the YouTube page makes, not their contents.

YouSubs changes one thing in your YouTube account, and only when you ask: if you press Unsubscribe in Ungrouped and confirm, it has YouTube's page unsubscribe you from that channel.
- YouTube's public video feeds for the channels in a group, when you open that group.

It only runs on `www.youtube.com`, and only makes requests to YouTube and its image servers.

**Deleting your data**

Uninstall YouSubs. Chrome then deletes what it kept on that computer. If you use Chrome sync, Google may keep a synced copy. To delete that too, choose Delete data at [chrome.google.com/sync](https://chrome.google.com/sync), which clears everything Chrome has synced, not only YouSubs.

Questions: [open an issue](https://github.com/sirbastio/yousubs/issues).
