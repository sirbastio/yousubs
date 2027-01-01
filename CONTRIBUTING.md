# Working on YouSubs

## Build it

You need Node 26 or later and Chrome 120 or later.

1. Run `npm install`, then `npm run build`.
2. Open `chrome://extensions` and turn on Developer mode.
3. Choose **Load unpacked** and pick the `dist` folder.

Chrome identifies a copy installed this way by its folder path. Groups only sync to another computer if `dist` is at exactly the same path there.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Builds a copy named YouSubs (local) into `dist`, again after every change |
| `npm run check` | Type check, tests and build |
| `npm run live` | Drives the built extension on live YouTube, signed out. Run `npx playwright-core install chromium` once first |
| `npm run pictures` | Makes the store pictures in `docs/store` from the real extension, with real channels from YouTube |
| `npm run package` | Makes the zip for the Chrome Web Store in `release` |

`npm run live -- 3 7` runs only the scenarios whose names start with 3 or 7. Screenshots go to the folder it prints, or to `EVIDENCE_DIR`. Set `CHROMIUM_PATH` to use a Chromium you already have.

The code runs in two places. `page.ts` runs inside YouTube's page, where it can read YouTube's own data and move between pages. `content.tsx` runs in the extension's separate world, where it draws the interface and saves groups. They talk through `bridge.ts`. Outside YouTube, `popup.tsx` is the toolbar popup, and `background.ts` puts the number on the toolbar icon.

## Try changes

Changes are tried on your own computer, so nothing waits for a review. Run `npm run dev` and load `dist` as above. After a change, press reload on YouSubs (local) in `chrome://extensions` and refresh YouTube. Turn off the store version meanwhile.

## Release

`main` is what's in the Chrome Web Store, or on its way there. Pull requests go into `staging`, where they are tried together, and `staging` then goes into `main`. Every pull request is checked. To release:

1. If the store text or privacy answers in `docs/store/listing.md` changed, change them in the [developer dashboard](https://chrome.google.com/webstore/devconsole) too. Google's API can't.
2. Raise the version with `npm version minor --no-git-tag-version` in the pull request, and merge it.

GitHub then uploads it for Google's review, and it goes public once approved. If an earlier version is still under review, GitHub tries again each day. A merge that doesn't raise the version releases nothing.

The landing page in `site` goes online with each merge to `main` that changes it, once GitHub Pages is on: in the repository's settings, under Pages, choose **GitHub Actions** as the source.

Releasing to the store needs one-time setup:

1. In [Google Cloud](https://console.cloud.google.com), make a project, turn on the Chrome Web Store API, and create a service account with no roles. Create a JSON key for it.
2. In the developer dashboard, open Settings under Publisher and add the service account's email.
3. In the repository's settings, under Secrets and variables, Actions, add the secret `CWS_SERVICE_ACCOUNT_KEY` (the whole JSON file) and the variables `CWS_PUBLISHER_ID` (from the same page) and `CWS_ITEM_ID` (the ID at the end of the store page's address). Then delete the downloaded key file.

[Decisions](docs/decisions.md) · [Glossary](docs/glossary.md) · [Store listing](docs/store/listing.md)
