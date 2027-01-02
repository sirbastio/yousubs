# Decisions

## Groups are separate from YouTube subscriptions

Adding a channel to a group never subscribes to it, and removing it never unsubscribes. The one thing YouSubs itself changes in a YouTube account is a subscription the user ends with the Unsubscribe button in Ungrouped, after confirming.

Remove and Unsubscribe both show a message with Undo for 8 seconds. YouTube is only asked to unsubscribe when that message goes away, because subscribing again would lose the channel's bell setting. If the tab closes first, the user stays subscribed and the channel comes back to Ungrouped at the next refresh.

Ticked channels in Ungrouped can be unsubscribed from together. The question lists their names, because a search may hide some of them, and one Undo brings them all back. YouTube is then asked about one channel at a time. The ones it refuses come back, and after three refusals YouSubs stops asking.

That button hands YouTube's page the same command its own button uses, so YouTube sends the request and YouSubs never handles login details.

## Ungrouped holds only subscriptions

The way out of Ungrouped is to join a group or be unsubscribed from, so it has no Remove button. A channel the user doesn't subscribe to is in YouSubs only because of its groups, and goes when it leaves the last one.

A channel stays in the list while its Group menu is open, so it can join several groups. It goes when the menu closes.

## Groups are saved in Chrome's sync storage

They follow the user's Chrome profile without an account or server. Chrome allows about 100 KB in total and 8 KB per item, so channels are spread over 64 items. A test covers 1,000 grouped channels.

Only channels in a group are synced. Subscriptions in no group are kept on each computer, which reads them from YouTube itself, so they take no room. Versions up to 0.2.0 synced them too. While one of those still runs on another computer it puts them back, and this version takes them out again. All group names share one item, which holds roughly 125 to 275 groups depending on their length.

Two computers changing the same item at once keep only the later change. If that loses a group, its subscribed channels show in Ungrouped.

## Groups choose from a fixed set of icons

They are outline icons in the size and weight YouTube's sidebar uses, so a group looks like one of YouTube's own rows. The open group's icon is filled, as YouTube does for the open page. Each drawing keeps its holes apart, so leaving them out fills it, and no second set is needed. A few, such as a football, would lose their inner lines and have their holes filled instead. Only the icon's key is saved, next to the group's name. A key this version doesn't know shows as a folder and stays saved, in case it came from a newer version. Ungrouped always has the folder.

## Groups stay in the order the user puts them

The whole row is the handle, so there is no extra icon. A drag is saved once, when the group is dropped. It is saved as "before these groups" rather than as a position, so a group added, deleted or moved on another computer in the meantime isn't lost or misplaced. Touch scrolls the sidebar instead of dragging, so the group's menu has Move up and Move down, which also serve keyboards and screen readers.

## A number marks groups with new videos

One read of YouTube's Subscriptions page lists the latest videos from every subscription, so YouSubs doesn't have to ask each channel. It reads the page at most every ten minutes, only when signed in and only if there is a group. After a failed read it waits an hour and says nothing.

The page gives dates as translated text, so YouSubs goes by order instead. Opening a group saves the IDs of the newest videos, and anything listed above them later is new. Several IDs are kept in case one of those videos is deleted, or stays on top because it is live. The Most relevant shelf above the list is skipped, because it isn't in order. A new group starts with nothing new.

The number takes the place of the grey channel count and is filled in, so the two differ by more than colour. It stops at 99+. The page lists only about the last 110 videos, so after a few days nothing the user has seen may be left on it. YouSubs then can't know how many it missed and shows what the list holds with a plus, such as 12+.

The list and what has been seen stay on this computer, because they change too often for Chrome's sync storage. Channels the user doesn't subscribe to aren't on that page, so they are never counted.

When several YouTube accounts share a Chrome profile, the sidebar shows the numbers of the one signed in. The toolbar popup and icon can't see that, so they use the account whose subscriptions were read last, which is the one last used on YouTube. Adding the accounts together would show videos the user can't find or clear without switching.

## The toolbar icon shows the total

A video whose channel is in two groups counts once, and still counts until both are opened. If a group's number is a minimum, so is the total. Nothing shows at zero.

Only an extension's background worker can set this number. The worker reads what is in Chrome's storage and asks YouTube nothing, so the total is what was known when YouTube was last open. It can't find new videos while YouTube is closed. Doing that would mean requests nobody asked for, and more permissions.

## Searching never loses a tick

The search box filters what YouSubs has already loaded and asks YouTube nothing. In Ungrouped, ticked channels stay ticked when a search hides them, so the user can search, tick, search again and add everything at once. The count and Group cover all ticked channels, and the count says how many aren't shown. The top tick box changes only the channels on screen.

## Topics are guessed from words, in the browser

Suggest groups compares word lists with a channel's name, its short description on YouTube's subscriptions page if there is one, and its video titles. No AI service sees anyone's subscriptions, and this adds about 37 KB (18 KB compressed) to the script on YouTube pages, together with the screen itself. A guess needs enough evidence and a clear lead over the next topic. Otherwise the channel stays in Ungrouped, because a wrong guess costs more trust than a missing one.

In December 2026 this was tried on 123 well-known channels it had not been tuned on. It placed 28% from names alone, 54% with descriptions and 72% with video titles too, and 94% to 98% of those were right. On 46 channels chosen to be hard it placed 41%, and 84% were right. The descriptions and titles were written from memory by the same author as the word lists, so expect less from real ones. The usual mistakes are channels that mix topics and names that mislead, such as Primitive Technology under Tech.

The same month it was tried on 160 real channels found by searching YouTube for random dictionary words. It placed 38% with video titles, and 97% of those were right. Words were then added from its mistakes on half of them. On the other half it now places 46%, and 95% are right.

Eighteen topics such as Design, Engineering and Philosophy were added later that month, with more words for AI and Maths, after 3Blue1Brown and an AI channel got no suggestion. When a description names several topics, the one it names first counts for a little more. The words were tuned on 41 real channels. On 14 others, too few to give a rate, Suggest groups places 6 instead of 5, all rightly.

A channel can fit several topics. The Group menu shows up to four, likeliest first. Groups the user has on those topics come first in the list. New ones, which pressing creates, come last, right above New group. The user picks, so weak evidence is enough there. Only topics with less than a third of the likeliest one's evidence are left out. Suggest groups ticks channels for the user, so it stays strict: it lists a channel under its other topics too, but unticked.

When what is saved doesn't settle the topic, the menu reads the channel's public page of videos, and its feed if that fails. It opens after 2.5 seconds at most. A suggestion that comes later is added to the open menu without reordering the groups. The page has the channel's description and tags as well as its titles. Tags are often the plainest evidence: a cook whose description only says "Subscribe" is tagged "Chef Cooking Food". Tags that YouTube fills in itself are ignored. Of 50 well-known channels, on some of which the words were tuned, 27 get no strict guess, and 2 get nothing in the menu.

In a title about playing music, a game or film counts for little, because the Zelda theme on a harp is music. A channel with five titles that clearly name a topic is placed even when most of its videos are about something else. A sport such as Basketball is part of Sport, so the two don't compete, and only one of them is offered as a new group.

The lists are mostly English, with the plainest words in 12 other languages. Other channels are placed less often, not worse. Common names such as Cook are not strong evidence. Nor is Programmer, since SethTheProgrammer is about anime: the videos then decide.

Video titles matter most when there is no description. So for channels that nothing saved settles, pressing the button reads their public feeds, or their pages when those fail, for at most 20 seconds, and shows how far it is. A new group is suggested from two channels up.

A group counts as being on a topic by its name, or by its icon if the name says nothing. A group on part of a topic, such as Football, doesn't get every sport.

When the name says nothing, as with Study, the group is about what the channels in it are about. A topic counts when at least two of them are on it, and more than a quarter of those with a clear topic. The Group menu then marks the group as suggested. Suggest groups ticks channels for the user, so there the topic must be more than half of the group. For this the short descriptions of grouped channels are kept too, on the user's computer. A group with fewer than two clear channels teaches nothing.

## Watched videos are hidden unless the user turns it off

The public feeds don't say what the user has watched, so YouSubs has to read their YouTube history page. Hide watched is on at first, because most people open a group to find something new. What it reads stays on the computer. Each YouTube account has its own switch, and turning it off deletes what was kept and stops the reading.

The page lists about the last 100 videos, so YouSubs keeps the IDs of watched ones, up to 2,000 per account, and nothing else about them. For the red bar it also keeps how much was watched of up to 500 that were started. A video counts as watched from 70%, because someone who got that far has usually seen what they came for. The page is over 3 MB, so it is read only while a group's videos are open, at most once a minute, and not for ten minutes after a failure. Shorts are listed differently there and are never hidden as watched.

## A channel is inactive only when its feed proves it

A moon in the Channels list marks channels whose last upload, Shorts included, is more than six months old, and channels whose feed is empty. People unsubscribe because of it, so a feed that fails, is missing (404), is cut off or can't be read never counts. Those channels' playlist pages don't count either, because their dates are rough. Such a channel has no mark, and no error shows, because nobody asked for anything.

Ungrouped can hold hundreds of channels, so feeds are read only when the list is open. The last upload time is remembered on this computer. An active channel is asked about again only once that upload is six months old, and an inactive one after a day.

## A shared link carries the whole group

There is no server to keep shared groups on, so the link holds the group's name, icon and channels, compressed, after the `#`. Browsers don't send that part when they request a page. Someone without YouSubs just sees YouTube's Subscriptions page. The link is a copy: later changes to the group don't reach people who have it.

Anyone can make a link, so YouSubs treats it as untrusted. It limits the size before and after unpacking, checks every ID and name, and refuses the whole link if something is wrong. A link can't rename a channel the user already has. Nothing is saved until they press Add group, and adding never subscribes to anything.

The `1.` at the start is the format's version. Change it if the format changes, so that older copies of YouSubs refuse the link and don't misread it.

## A backup file only ever adds

Export groups writes every group in order, with its ID, name, icon and channels, as readable JSON. Subscriptions, account codes and everything YouSubs remembers from YouTube are left out, because they come back by themselves.

Importing never removes, renames or reorders anything, and the same file twice adds nothing the second time:

- A group with the same ID is the same group, even if it has been renamed since. Otherwise one with the same name is, ignoring capitals. It keeps its name, icon and place, and gains the channels it lacks.
- Two groups in the file never become one. If a name is already used by another of them, the new group gets a number.
- Any other group is added after the existing ones, with the ID it had.
- A channel YouSubs knows keeps its name. One the user doesn't subscribe to joins its group and isn't subscribed to.

The file is as untrusted as a shared link. Its size, version and every ID, name and icon are checked, and one fault refuses the whole file. An icon this version doesn't know is kept, as it is in storage. All groups and their channels are saved in one write, so if storage is full nothing changes. Raise the version in the file if the format changes, so that older copies of YouSubs refuse it.

On some systems Chrome closes the popup when a file dialog opens, which would lose the import. Import groups therefore opens the popup's own page in a tab, where the file is chosen and the result shown. Exporting works from the popup itself: the download finishes even if the popup closes at once.

## Videos come from YouTube's public feeds, not its API

The YouTube Data API would give complete subscription lists and video lengths. It would also need every user to sign in with Google, and all users would share one daily quota. The public feeds need neither, but stop at 15 uploads per channel.

The feeds are also unreliable. In December 2026 they answered most requests with an error for days, for many channels, while the next request sometimes worked. So a channel has three ways to show its videos, and is named as not loaded only when all of them fail:

- YouSubs asks for the feed up to 12 times over about 40 seconds, and at most 300 times more in all for a long list.
- After the first failure it reads two of the channel's playlist pages, for up to 60 channels at a time: every upload (`UU` in place of the channel ID's `UC`) and only Shorts (`UUSH`), because the first doesn't say which are Shorts. They are large and say only roughly when a video came out, so the feed's answer replaces them. They are requested without cookies and in English, because their dates can only be read in one language. Titles YouTube translates may therefore show in English until the feed answers.
- It remembers each channel's last 30 videos on this computer.

Shorts count towards those 15. When a channel's feed contains Shorts, YouSubs also reads the feed of its regular videos, so hiding Shorts doesn't leave gaps. That feed's address (`UULF` in place of the channel ID's `UC`) isn't documented by YouTube.

## Videos appear together, under YouTube's red bar

YouTube keeps still while it reads a page, runs a red bar along the top, and then shows everything at once. YouSubs does the same with YouTube's own bar, which has a start and a finish. YouTube ends the bar when its own page is ready, so YouSubs starts it again if a group isn't.

The videos remembered from last time show at once when most of a group's channels have some. Otherwise grey boxes stand in, for at most 6 seconds. Fresh videos replace either in one go, once every channel has been asked. Channels that failed are asked again without the bar, and what they bring shows at the end. 12 feeds are read at a time.

## Tabs opened before an update ask to be reloaded

When YouSubs updates, Chrome leaves the old copy running in tabs that are already open but stops it from reading or saving anything. A group would load forever there. So a group, the Groups page or a shared group shows a message and a Reload button instead, and the same page opens again after it.

## Shorts have a shelf of their own

Shorts sit on one shelf below the second row of videos, or the third video when there is one column, so they never mix with the videos. That is where YouTube's homepage has them. The shelf copies YouTube's icon, sizes and columns, and shows one row until the user asks for more. A Short opens in YouTube's Shorts player. Show Shorts is on at first, and YouSubs remembers it when it's turned off.

## Live and upcoming videos are hidden at first

They can't be watched at any time like the rest, and one can stay on top for days. Options has a switch to show them. The public feeds don't say which videos these are, but YouTube's pages show a word where the length would be, in any language. YouSubs takes that from the pages it already reads for lengths, so a live video that isn't on the Subscriptions page may show for a moment first. It isn't remembered with a group's videos, because a live video becomes an ordinary one when it ends. Hidden videos don't count as new, and do once they have ended.

## Trending compares a video with its own channel

YouTube gives no trending score, so YouSubs makes one from the videos it already has, about the latest 15 from each channel, with no new request. A video's views are divided by the channel's usual views (the middle one of those 15, with Shorts apart), or the biggest channel would always lead. That is then divided by its age in days, or old hits would stay on top. The first three days count the same, to give a new video time to grow. Only videos from the last two weeks count, so a good old video from a quiet channel never shows, and a quiet group can have none. The usual views still come from all 15. It shows the top 50. Hide watched, Shorts and live videos work as on the Videos tab.

## Subscriptions appear by themselves

One request for YouTube's subscriptions page returns the list, so nobody has to open that page or press Import. YouSubs asks when the user opens YouTube or comes back to its tab (at most once a minute), every ten minutes while they browse, and a few seconds after they subscribe or unsubscribe. YouTube doesn't tell a page about a subscription made on another device, so opening or returning is the first chance to notice one. After a failed read it waits an hour. The page is about 3 MB, which is why it isn't read more often.

There is no refresh button and no message when it works. YouSubs speaks up only when the user has something to do: a grouped channel they unsubscribed from, a list YouTube sent only part of, or full storage. An ungrouped channel is only there because of the subscription, so it goes without asking.

When the user unsubscribes on one of YouTube's own pages, an ungrouped channel goes at once, in every open tab. YouTube's buttons tell the rest of the page which channel they are for, and YouSubs listens to that. The refresh that follows takes some seconds, longer with more than 200 subscriptions, and doesn't come at all when the tab is closed first.

The list is copied rather than read afresh each time because YouTube has no quick way to ask for it, and groups need somewhere to live anyway.

That page may stop at 200 channels, and nothing on it says so. Sorted A-Z, it sends 100 and promises the rest. So when a list is cut off, YouSubs asks for the A-Z order and then for each next part. It gives YouTube's own code the request to send, as with unsubscribing, because sending it from YouSubs would mean building a login token from the user's cookies.

YouTube remembers the order asked for last, also when that is a later part of A-Z. So at the end, once the channels are saved and shown, YouSubs asks for the order the user had, after two seconds, because YouTube ignores a change that follows the last one within about a second. It saves that order first and forgets it only once the page is seen in another order than A-Z, so a tab that closes halfway is put right on the next visit. All this happens after subscribing or unsubscribing and otherwise at most once an hour, and not while the user has that page open, where the list would change under them.

## Groups sits inside YouTube's Subscriptions block

YouTube deletes anything placed between its sidebar rows when it redraws them. The Groups list is added to the end of the Subscriptions block instead, which YouTube leaves alone. Signed out, that block doesn't exist, so Groups gets a section of its own below the first one.

## Groups opens a page, and only its arrow folds the list

It works like YouTube's own Subscriptions row above it. The page has a row for each group, in the user's order, with one line of its trending videos, ranked as on the group's Trending tab and without the ones watched. The newest are one click away, in the group. Ungrouped isn't on it, because it is a list to sort and not something to watch. Shorts aren't either, because they need a shelf of their own.

A group's videos count as seen only once the group itself is opened, because one line rarely shows all the new ones.

Opening every group at once could mean hundreds of requests. So each row first shows the videos YouSubs remembers, and reads its channels' feeds only when it is within about a row of the screen. A row with nothing remembered is as tall as one with videos, or many would be near at once. A channel in several groups is read once, as elsewhere.

Its address says `groups` where a group's ID would be. IDs are eight characters, so the two can't clash.

## The group page copies YouTube's own layout

Columns, spacing and text match YouTube's Subscriptions page as measured in December 2026: one column, then two from 548 px of page width, three from 874 px and four from 1672 px.

Colours and the basic text style come from the variables YouTube publishes to its own pages (`--yt-sys-…`), with fixed values as a fallback, so a change there shows here too. Its headings have no such variable, so their font, YouTube Marquee at its narrowest, is copied by hand.

Buttons and tabs carry the class names of YouTube's own (`ytSpecButtonShapeNext…`, `ytChipShape…`), and buttons the soft light YouTube lays over its own (`contribYtLightShape…`), and YouSubs reads YouTube's rules for those from the page into its own part of it. YouTube's components themselves can't be used, because they only work with YouTube's data and code around them. If YouTube renames the classes, a plain look in a CSS layer takes over. The toolbar popup always has that look.

A card lights up under the mouse or the keyboard as YouTube's do, in the colours YouTube picked for that video. They come with each card on the Subscriptions page underneath, so about the newest 110 videos have them at once. The channel page that is read for the moving picture has them for its latest 30, so an older video starts neutral and gets its colours about when it starts to move. The playlists have none, and YouSubs asks for nothing just for colours, so the rest stay neutral. YouTube gives Shorts no colours either, only a grey glow. Colours aren't remembered, because the page that brings them is read again anyway.

The public feeds have no video lengths. They come from YouTube's own Subscriptions page, which is loaded underneath a group anyway, and for older videos from the channel's playlist page, once. That page stops at a hundred uploads, so when a channel's Shorts crowd a video out, its playlist without Shorts is read too. Live videos have none.

## Hovering uses YouTube's own player, with YouTube's own command

YouTube has one preview player per page. An event inside the page opens it over any element, so a YouSubs card gets the same player, sound, captions and seeking as a YouTube card. The player finds its place through an element outside of YouSubs' shadow root, which a slot puts inside the card.

The command must be the one YouTube made for that video. A command without YouTube's marker also plays, but YouTube counts it as watching: tests showed an ad first, and the video landed in the watch history. YouTube refuses a marker it didn't make. So YouSubs only uses the commands on YouTube's Subscriptions page, which YouTube has already loaded underneath the group: about the newest 110 videos and a dozen Shorts. Those are rarely the Shorts a group shows, and YouTube's page of all new Shorts has no commands, so most Shorts stay still.

Other videos show the moving picture YouTube itself uses on channel pages. Its address is signed, so YouSubs reads the channel's page, once per channel, only when the mouse is over such a video. If Inline playback is off in YouTube's settings, YouSubs shows neither.

## The ⋯ menu is YouTube's own

Each card on a YouTube page comes with the command that opens its menu. YouSubs hands that command to YouTube's page with its own ⋯ button as the place to open, so YouTube draws the menu and carries out what is pressed. The items follow the account and language, such as Download with Premium. YouSubs only puts the keyboard focus back on the button, because YouTube can't find it inside the shadow root.

The Subscriptions page underneath a group has the command for only about the newest 110 videos, which can be few of a group's. For the others, YouSubs reads the channel's playlist of uploads or Shorts when ⋯ is pressed, once per channel until the page is reloaded. It takes about half a second. It is read signed in, unlike when a feed fails, because the items depend on the account. If a channel's many Shorts push a video out of the first 100 uploads, its playlist without Shorts has it.

Hide is left out. It tells YouTube to take the video off its own Subscriptions page, and in a group nothing would seem to happen. YouTube's menu for Shorts has fewer items than the one for videos, and YouSubs doesn't add any.

The mouse on ⋯ doesn't start the preview, and stops one that is playing.

## Refreshing keeps YouTube accounts apart

Two people, or two accounts, can share a Chrome profile. Each channel remembers which accounts subscribe to it, as a short one-way code. YouSubs counts a channel as unsubscribed only when the last account that subscribed to it no longer does. If it can't tell which account the list belongs to, it doesn't use the list.

## Refreshing never treats a doubtful list as complete

When the list has exactly 200 rows, promises more, has a row YouSubs can't read, or lacks a subscription the sidebar shows, YouSubs adds what it found but doesn't look for unsubscribed channels. A cut-off list only counts as complete once its last part has been read.

## The toolbar popup is a shortcut, not a second home

It lists the groups, opens one on YouTube, and shows how full sync storage is. Making and changing groups stays on YouTube, except for importing a backup. Chrome doesn't tell extensions whether sync is on, so the popup says what sync needs and links to Chrome's own setting. It needs no permission: a YouTube tab in front is asked to open the group by message, and anything else gets a new tab.

## Staging is local, and main is production

A beta listing in the store would need Google's review for every change, so changes are tried from a local build. Merging a raised version to `main` submits it to the store. The version is raised by hand, so that small merges can be released together and don't queue up for review.

A new version never cancels one under review, because that would start the wait again.
