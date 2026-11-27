# Configuration: email

Email notifications are optional. In-app notifications continue to work automatically for people who can view an alert rule.

## Add an SMTP account

An administrator can add multiple accounts in **Configuration → SMTP accounts → Add SMTP account**.

1. Give the account a recognizable name.
2. Enter the SMTP host and port supplied by your email provider.
3. Select the encryption mode. STARTTLS commonly uses port 587; TLS commonly uses port 465. Use None only for a relay that is intended to accept unencrypted connections.
4. Enter the username and password or app password. Leave the username blank if your relay does not require authentication.
5. Enter the sender email and, optionally, a sender name.
6. Save, then choose **Test connection** to verify connectivity and authentication. This check does not send an email or confirm acceptance of every sender/recipient address.

Passwords are encrypted and are never shown again. Leaving the password blank when editing preserves the saved password. Removing the username switches to an unauthenticated relay and removes the saved password. An account referenced by an alert cannot be deleted until its references are removed.

SMTP accounts are managed here, rather than through environment variables. Editors can choose an account when creating an alert, but cannot view its connection settings or credentials.

## Choose recipients in an alert

In the alert editor's **Notifications** section, select one SMTP account and add one or more recipient email addresses. Press Enter or paste a comma-separated list; addresses are also added when the field loses focus. Each rule supports up to 50 unique addresses. To disable email for a rule, choose **In-app only**. Adding an account in Configuration does not enable email on existing rules.

Each recipient gets a separate email, so the other addresses are not disclosed. Recipients do not need an Observed account. In-app notifications continue to follow alert access independently of the email list.

## Firing, recovery, and delivery

Firing and recovery use the same compact layout. The card and footer are centered at a maximum width of 640 px and shrink to fit narrower message panes, with a narrow outer gutter. Inside the card, the status and alert name come first, followed by the current value and threshold side by side. Source, event time, severity, and an optional summary appear below. They contain both HTML and plain-text versions. Event times use `OBSERVE_TIMEZONE` (UTC by default) and include the zone identifier. Values use the query output; the alert name does not convert units.

Successful deliveries are tracked per recipient. Repeated evaluations do not resend the same firing event to successful recipients. Failed deliveries are retried while the corresponding firing/recovery state still applies. Recovery is sent only to recipients who received firing. Query errors and missing readings are not recovery events. Preview never sends email.

Changing the sender account restarts email delivery tracking for that rule. Removing a recipient stops future delivery to that address. Changing an account's credentials does not resend already successful messages. Pause and mute still apply to notification delivery as described in [Alerts](../guides/alerts.md).

Delivery errors appear in alert evaluation history and do not prevent in-app events from being saved. SMTP acceptance means the receiving server accepted the message, not that it reached the inbox. Spam filtering, provider restrictions, and downstream rejection are outside Observed's control. Delivery is not exactly-once if the process stops after SMTP acceptance but before delivery state is saved.

If mail is missing, check the account's connection test, sender restrictions, recipient spelling, spam folder, provider limits, outbound network access, enabled/mute state, and the alert's delivery error. Use controlled test data and test inboxes when validating notifications.

## Logo and delivery footer

Firing and recovery emails display the AMTI logo in the card header using the configured public image URL. A compact footer below the card identifies the individual recipient: “Sent to recipient@example.com by Observed.” It also states that the message is an automated alert notification and asks recipients not to reply. Each recipient receives a separate message with their own address; retries and recovery keep the same delivery rules. The plain-text version includes the same footer.

The logo is the email's only remote asset. Email clients may block remote images; the logo has AMTI alternative text and alert details remain available without loading it. No external fonts or scripts are required.
