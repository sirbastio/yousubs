# Decisions

## Groups are separate from YouTube subscriptions

Adding a channel to a group never subscribes to it, and taking it out never unsubscribes. The one thing YouSubs changes in a YouTube account is a subscription the user ends with the Unsubscribe button in Ungrouped, after confirming.

That button hands YouTube's page the same command its own button uses, so YouTube sends the request and YouSubs never handles login details.

## Ungrouped holds only subscriptions

The way out of Ungrouped is to join a group or be unsubscribed from, so it has no Remove button. A channel the user doesn't subscribe to is in YouSubs only because of its groups, and goes when it leaves the last one.

## Groups are saved in Chrome's sync storage

They follow the user's Chrome profile without an account or server. Chrome allows about 100 KB in total and 8 KB per item, so channels are spread over 64 items. A test covers 1,000 channels. All group names share one item, which holds roughly 125 to 275 groups depending on their length.

Two computers changing the same item at once keep only the later change. If that loses a group, its subscribed channels show in Ungrouped.

## Groups choose from a fixed set of icons

They are outline icons in the weight YouTube's sidebar uses, so a group looks like one of YouTube's own rows. Only the icon's key is saved, next to the group's name. A key this version doesn't know shows as a folder and stays saved, in case it came from a newer version. Ungrouped always has the folder.

## Videos come from YouTube's public feeds, not its API

The YouTube Data API would give complete subscription lists and video lengths. It would also need every user to sign in with Google, and all users would share one daily quota. The public feeds need neither, but stop at 15 uploads per channel.

Shorts count towards those 15. When a channel's feed contains Shorts, YouSubs also reads the feed of its regular videos, so hiding Shorts doesn't leave gaps. That feed's address (`UULF` in place of the channel ID's `UC`) isn't documented by YouTube.

## Subscriptions appear by themselves

One request for YouTube's subscriptions page returns the list, so nobody has to open that page or press Import. YouSubs asks when the user opens YouTube or comes back to its tab (at most once a minute), every ten minutes while they browse, and a few seconds after they subscribe or unsubscribe. YouTube doesn't tell a page about a subscription made on another device, so opening or returning is the first chance to notice one. After a failed read it waits an hour. The page is about 3 MB, which is why it isn't read more often.

There is no refresh button and no message when it works. YouSubs speaks up only when the user has something to do: a grouped channel they unsubscribed from, a list YouTube sent only part of, or full storage. An ungrouped channel is only there because of the subscription, so it goes without asking.

The list is copied rather than read afresh each time because YouTube has no quick way to ask for it, and groups need somewhere to live anyway.

When the user sorts that page A-Z, YouTube sends 100 channels and loads the rest through its internal API. Calling that from YouSubs would mean building a login token from the user's cookies, so YouSubs asks them to choose Most relevant instead.

## Groups sits inside YouTube's Subscriptions block

YouTube deletes anything placed between its sidebar rows when it redraws them. The Groups list is added to the end of the Subscriptions block instead, which YouTube leaves alone. Signed out, that block doesn't exist, so Groups gets a section of its own below the first one.

## The group page copies YouTube's own layout

Columns, spacing and text match YouTube's Subscriptions page as measured in December 2026: one column, then two from 548 px of page width, three from 874 px and four from 1672 px. Video lengths are missing because the public feeds don't include them.

## Refreshing keeps YouTube accounts apart

Two people, or two accounts, can share a Chrome profile. Each channel remembers which accounts subscribe to it, as a short one-way code. YouSubs counts a channel as unsubscribed only when the last account that subscribed to it no longer does. If it can't tell which account the list belongs to, it doesn't use the list.

## Refreshing never treats a doubtful list as complete

YouTube's subscriptions page may stop at 200 channels. When the list has exactly 200 rows, has a row YouSubs can't read, promises more, or lacks a subscription the sidebar shows, YouSubs adds what it found but doesn't look for unsubscribed channels.
