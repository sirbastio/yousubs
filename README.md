# YouSubs

A simple, native-feeling YouTube subscription manager with no bloat. It's a free Chrome extension that organizes your subscriptions into groups, like folders, right in YouTube's sidebar.

![A YouSubs group open inside YouTube](docs/store/1-groups.png)

- **Add to group** sits next to Subscribe on every channel page, video and Short. On a video by several creators it asks which one. A channel can be in several groups, subscribed or not.
- **Your groups** are in YouTube's sidebar, in a **Groups** list under Subscriptions. Open one to see its channels' latest videos, newest first. Their Shorts have a shelf of their own, which you can turn off in the options menu.
- **Your subscriptions** appear in Ungrouped by themselves, ready to sort. When you subscribe to a channel on YouTube it follows within seconds. Subscriptions made elsewhere, such as on your phone, are there when you next open YouTube or come back to its tab.
- **See what's new**: a blue number on a group counts the videos that channels you subscribe to in it have posted since you last opened it. The total is on the toolbar icon, as of when YouTube was last open.
- **Your order, your icons**: drag groups up or down in the sidebar, or use Move up and Move down in a group's menu. Search over 100 icons to pick one for each.
- **Preview a video**: hold the mouse over it and it plays right there, as on YouTube. Older videos show a short moving picture instead. A red bar shows how far you got in a video you started.
- **Search a group**: type part of a channel's name or a video's title to narrow the page. In Ungrouped, ticks stay while you search for more channels.
- **Hide watched** leaves out the videos you've already seen, in every group. Turn it off in the options menu to see everything.
- **Spot inactive channels**: in the Channels list, a small moon marks the ones with nothing new in six months. Point at it to see when they last posted.
- **Share a group**: choose Copy link in its menu. Anyone with YouSubs can open the link, see the channels and add the group as their own.
- **Back up your groups**: Export groups in the toolbar popup saves them all to a file. Import groups adds them back, on this computer or another, and never removes anything.
- **Sort several at once**: tick channels in Ungrouped and add them all to a group together.
- **Unsubscribe** from a channel right there in Ungrouped, after a quick check that you meant it.
- **Unsubscribed on YouTube?** An ungrouped channel goes too. If you'd put it in a group, a small note under Groups asks whether to keep it.
- **From the toolbar**: click the YouSubs icon to jump to a group from any tab and see how much sync space your groups take. It also links to reviews and feedback.
- **No account, server or API key.** Groups sync through your own Chrome profile. See [PRIVACY.md](PRIVACY.md).

YouSubs is an independent project, not affiliated with or endorsed by YouTube or Google.

## Install from source

You need Node 26 or later and Chrome 120 or later.

1. Run `npm install`, then `npm run build`.
2. Open `chrome://extensions` and turn on Developer mode.
3. Choose **Load unpacked** and pick the `dist` folder.

Chrome identifies a copy installed this way by its folder path. Groups only sync to another computer if `dist` is at exactly the same path there.

## Work on it

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds a copy named YouSubs (local) into `dist`, again after every change |
| `npm run check` | Type check, tests and build |
| `npm run live` | Drives the built extension on live YouTube, signed out. Run `npx playwright-core install chromium` once first |
| `npm run pictures` | Makes the store pictures in `docs/store` from the real extension, with real channels from YouTube |
| `npm run package` | Makes the zip for the Chrome Web Store in `release` |

`npm run live -- 3 7` runs only the scenarios whose names start with 3 or 7. Screenshots go to the folder it prints, or to `EVIDENCE_DIR`. Set `CHROMIUM_PATH` to use a Chromium you already have.

The code runs in two places. `page.ts` runs inside YouTube's page, where it can read YouTube's own data and move between pages. `content.tsx` runs in the extension's separate world, where it draws the interface and saves groups. They talk through `bridge.ts`. Outside YouTube, `popup.tsx` is the toolbar popup, and `background.ts` puts the number on the toolbar icon.

### Try changes

Your own computer is the staging version, so nothing waits for a review. Run `npm run dev` and load `dist` as above. After a change, press reload on YouSubs (local) in `chrome://extensions` and refresh YouTube. Turn off the store version meanwhile.

### Release

`main` is what's in the Chrome Web Store, or on its way there. Every pull request is checked. To release:

1. If the store text or privacy answers in `docs/store/listing.md` changed, change them in the [developer dashboard](https://chrome.google.com/webstore/devconsole) too. Google's API can't.
2. Raise the version with `npm version minor --no-git-tag-version` in the pull request, and merge it.

GitHub then uploads it for Google's review, and it goes public once approved. If an earlier version is still under review, GitHub tries again each day. A merge that doesn't raise the version releases nothing.

This needs one-time setup:

1. In [Google Cloud](https://console.cloud.google.com), make a project, turn on the Chrome Web Store API, and create a service account with no roles. Create a JSON key for it.
2. In the developer dashboard, open Settings under Publisher and add the service account's email.
3. In the repository's settings, under Secrets and variables, Actions, add the secret `CWS_SERVICE_ACCOUNT_KEY` (the whole JSON file) and the variables `CWS_PUBLISHER_ID` (from the same page) and `CWS_ITEM_ID` (the ID at the end of the store page's address). Then delete the downloaded key file.

[Decisions](docs/decisions.md) · [Glossary](docs/glossary.md) · [Store listing](docs/store/listing.md)

## Known limits

- Only the videos on YouTube's own Subscriptions page, about the newest 110, can play under the mouse. Most Shorts stay still, because that page only has about a dozen.
- A group shows each channel's 15 or so most recent videos, because that's all YouTube's feeds include.
- YouTube's subscriptions page may stop at 200 channels. When it lists exactly 200, YouSubs adds them but doesn't look for ones you've unsubscribed from.
- If you sort YouTube's All subscriptions page A-Z, it only sends 100 channels at first. Choose Most relevant there to bring in the rest.
- YouTube can change its pages at any time, which may hide the button or sidebar until YouSubs is updated.
- Uninstalling may delete your groups. Export them first if you want them back.

## Licence

[MIT](LICENSE). The group icons are from Google's [Material Symbols](https://fonts.google.com/icons), under the [Apache License 2.0](static/licenses/material-symbols.txt).
