# Notifications

Notifications keep you informed when an alert fires or recovers. They follow the alert rules you can view, with no separate notification setup.

## Open your inbox

Choose the bell in the header to see recent notifications. Each item shows the alert, source, relevant values, and event time. Choose **Mark as read** for an individual item, or **Mark all read**. Items retain a simple text layout with a status icon, alert name, source, current value, threshold, summary, and complete timestamp. The time and read action share a row when space allows and wrap on small screens.

Read status is personal to your account. The unread count can be larger than the recent list. An empty inbox means there are no available notifications yet; you may also need access to the relevant alert rules.

The bell remains available even when no alert rules are assigned to you. Kiosk mode hides the main header, including the bell.

## Realtime updates

New events appear automatically while you are signed in. Alert pop-ups are enabled by default. Turn them off under **Profile → Notifications → Alert pop-ups** if you prefer to use the inbox only.

Turning pop-ups back on shows future events rather than replaying old ones. Signing out clears the previous account's notification display.

If an administrator removes your access to an alert, its notifications are no longer available to you. email delivery is optional and separate from the inbox; see [Email configuration](../configuration/email.md).

## Load older notifications

Scroll down inside the inbox to load older notifications automatically, 25 at a time. Realtime events continue to appear at the top without discarding the history you have loaded. A retry action appears if loading fails. Opening the inbox again starts from the latest events. Access checks apply to every history request, and timestamps and event cursors retain their original ordering.
