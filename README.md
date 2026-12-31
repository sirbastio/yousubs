<div align="center">

<img src="docs/store/icon.svg" width="96" alt="">

# YouSubs

**A simple YouTube subscription manager.**<br>
Sort your channels into groups, right in YouTube's sidebar.

**[Add to Chrome, it's free](https://chromewebstore.google.com/detail/yousubs/klilmdjnbbkaabpcmaamfmagnmjieocn)** · [Website](https://sirbastio.github.io/yousubs/) · [Privacy](PRIVACY.md)

<img src="docs/readme/demo.webp" width="760" alt="Channels sort themselves into groups, one is added in two clicks, a group opens, and watched videos are hidden">

</div>

- **Feels native.** Your groups look like part of YouTube.
- **No bloat.** No new account, ads, tracking or settings page.
- **Free forever.** Every feature, no paid version, open source.

## What it does

| | |
| --- | --- |
| **Sort** | Add a channel from its page, a video or a Short. Tick many at once in Ungrouped, where your subscriptions appear by themselves, to add them to a group or unsubscribe from them. Suggest groups sorts them by topic, for you to check and add. Add to group puts the ones that fit a channel first, or offers to create one. |
| **Watch** | Open a group for its latest videos, newest first, with Shorts on a shelf of their own, or Trending for the ones doing better than usual for their channel. Hold the mouse over a video to preview it, or press ⋯ for YouTube's own menu: queue, Watch later, playlists and more. |
| **Hide** | Leave out videos you've already watched, and turn Shorts off. Live and upcoming videos stay out until you turn them on. |
| **Find** | Search inside a group. A blue number counts a group's new videos, and a moon marks channels with nothing new in six months. |
| **Make it yours** | Pick from over 100 icons and drag groups into any order. |
| **Share** | Send a group as a link. Anyone with YouSubs can add it as their own. |
| **Take it with you** | Groups sync through Chrome, or save them to a file. Open any of them from the toolbar. |

Suggest groups, the numbers, the toolbar menu, saving to a file, and the options menu for Hide watched and Shorts come with version 0.3.0, which is on its way to the store. The ⋯ menu, unsubscribing from many at once, hiding live videos, Trending, and the Groups page with the newest videos of every group come after that.

<p align="center">
<img src="docs/store/1-groups.png" width="49%" alt="Groups in YouTube's sidebar beside a group's videos">
<img src="docs/store/2-add-to-group.png" width="49%" alt="The Add to group button on a channel page">
<img src="docs/store/3-toolbar-and-icons.png" width="49%" alt="The toolbar menu and the icon picker">
<img src="docs/store/4-hide-watched-and-shorts.png" width="49%" alt="The options menu with Hide watched and Show Shorts">
</p>

## Good to know

- **What it reads:** your YouTube subscriptions and watch history, to fill your groups and hide what you've seen. YouSubs has no server, so none of it reaches the developer. [PRIVACY.md](PRIVACY.md) has the full list.
- **Adding a channel to a group never subscribes you**, and removing it never unsubscribes you. Remove and Unsubscribe can both be undone for a few seconds.
- **On a video by several creators**, Add to group asks which one.
- **If you unsubscribe on YouTube**, an ungrouped channel goes too. For a grouped one, a small note asks whether to keep it.

<details>
<summary><b>Known limits</b></summary>

- Only the videos on YouTube's own Subscriptions page, about the newest 110, can play under the mouse. Most Shorts stay still, because that page only has about a dozen.
- The ⋯ menu leaves out Hide, which only works on YouTube's own page. On Shorts, YouTube's menu is shorter than on videos.
- A group shows each channel's 15 or so most recent videos, because that's all YouTube's feeds include.
- YouTube's subscriptions page may stop at 200 channels. When it lists exactly 200, YouSubs adds them but doesn't look for ones you've unsubscribed from.
- If you sort YouTube's All subscriptions page A-Z, it only sends 100 channels at first. Choose Most relevant there to bring in the rest.
- Suggested groups are guesses from words, so check them before adding. Channels without a clear topic are left out, which is more common in languages other than English.
- YouTube can change its pages at any time, which may hide the button or sidebar until YouSubs is updated.
- Uninstalling may delete your groups. Export them first if you want them back.

</details>

## Help out

Found a bug or have an idea? [Open an issue](https://github.com/sirbastio/yousubs/issues). To build it yourself or change it, see [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[MIT](LICENSE). The group icons are from Google's [Material Symbols](https://fonts.google.com/icons), under the [Apache License 2.0](static/licenses/material-symbols.txt).

YouSubs is an independent project, not affiliated with or endorsed by YouTube or Google.
