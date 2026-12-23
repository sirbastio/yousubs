# Decisions

## Groups are separate from YouTube subscriptions

Adding a channel to a group never subscribes to it, and removing it never unsubscribes. YouSubs doesn't change anything in a YouTube account.

## Groups are saved in Chrome's sync storage

They follow the user's Chrome profile without an account or server. Chrome allows about 100 KB in total and 8 KB per item, so channels are spread over 64 items. A test covers 1,000 channels. All group names share one item, which holds roughly 125 to 275 groups depending on their length.

Two computers changing the same item at once keep only the later change. If that loses a group, its channels show in Ungrouped.

## Videos come from YouTube's public feeds, not its API

The YouTube Data API would give complete subscription lists and video lengths. It would also need every user to sign in with Google, and all users would share one daily quota. The public feeds need neither, but stop at 15 uploads per channel.

## Import never treats a doubtful list as complete

YouTube's subscriptions page may stop at 200 channels. When the list has exactly 200 rows, has a row YouSubs can't read, stops loading early, or lacks a subscription the sidebar shows, YouSubs says so and doesn't ask about unsubscribed channels.
