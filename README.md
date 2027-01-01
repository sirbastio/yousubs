<div align="center">

<img src="docs/store/icon.svg" width="96" alt="">

# YouSubs

Sort your YouTube subscriptions into groups, right in YouTube's sidebar.<br>
Free and open source, with no ads and no new account.

**[Add to Chrome](https://chromewebstore.google.com/detail/yousubs/klilmdjnbbkaabpcmaamfmagnmjieocn)** · [Website](https://sirbastio.github.io/yousubs/)

<img src="docs/readme/demo.webp" width="760" alt="Demo: channels are sorted into groups, a channel is added to a suggested group, a group opens with only its channels' videos, and watched videos are hidden">

</div>

## What it does

- **Sort:** add a channel from its page, a video or a Short. YouSubs suggests groups that fit.
- **Watch:** open a group to see only its channels, newest first, or what's trending among them.
- **Hide:** leave out watched videos and Shorts. Live and upcoming videos are hidden until you turn them on.
- **Clean up:** see which channels have gone quiet, and unsubscribe from many at once.
- **Share and keep:** send a group as a link, sync through Chrome, or save your groups to a file.

## Good to know

- Adding a channel to a group never subscribes you. Removing it never unsubscribes you.
- A group shows about the last 15 videos from each channel.
- Suggestions are guesses, and work best for channels in English.
- If YouTube changes its pages, parts of YouSubs may stop working until it's updated.
- Uninstalling may delete your groups. To keep them, first choose Export groups in the toolbar menu.

## Privacy

YouSubs reads your subscriptions and watch history to fill your groups and hide what you've seen. It has no server or tracking, and the developer never receives your data. Turn off Hide watched and it stops reading your history. [Full details](PRIVACY.md)

## Run it yourself

You need Node 26 and Chrome 120, or later.

```sh
git clone https://github.com/sirbastio/yousubs.git
cd yousubs
npm install
npm run build
```

Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and pick the `dist` folder.

Before sending a change, run `npm run check`. [CONTRIBUTING.md](CONTRIBUTING.md) has the rest. Found a bug or have an idea? [Open an issue](https://github.com/sirbastio/yousubs/issues).

## Licence

[MIT](LICENSE). Group icons are Google's [Material Symbols](https://fonts.google.com/icons), under the [Apache License 2.0](static/licenses/material-symbols.txt).

Not affiliated with YouTube or Google.
