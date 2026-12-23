# Privacy

YouSubs has no server, analytics or ads. Its developer never receives any of your data.

**What it stores**

- Your groups, and the names and IDs of the channels in YouSubs. For imported channels it also keeps a short code for the YouTube account they came from, made from the account's ID by one-way scrambling (SHA-256, cut to 8 characters). That stops YouSubs mixing up two accounts. This is kept in Chrome's sync storage. If Chrome sync is on, Google copies it between your own devices.
- The web addresses of those channels' pictures, kept only on this computer.

**What it reads**

- The channel shown on the YouTube page you're on, so the button knows what to add.
- Your YouTube subscriptions page, the subscriptions in YouTube's sidebar, and which account is signed in, only when you choose Import.
- YouTube's public video feeds for the channels in a group, when you open that group.

It only runs on `www.youtube.com`, and only makes requests to YouTube and its image servers.

**Deleting your data**

Delete your groups, then remove the channels from Ungrouped. That also deletes their picture addresses. To be sure nothing is left in Chrome sync, do this before you uninstall YouSubs.

Questions: [open an issue](https://github.com/sirbastio/yousubs/issues).
