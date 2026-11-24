# Alerts

Alert rules monitor a metric against a condition and notify you when it fires or recovers.

## Create an alert rule

Admins and Editors can create rules when a data source is available. To change an existing rule, you need Edit access.

1. Open **Alerts → New alert rule**.
2. Enter a clear name and choose the data source and metric to monitor.
3. Preview the results and select the value to evaluate.
4. Choose how to summarize the results, such as the latest value or average.
5. Set the comparison and threshold.
6. Choose how often to check and how long the condition must remain true before firing.
7. Optionally select an SMTP account and add recipient email addresses, then save the rule.

In-app notifications work automatically for users who can view the rule. Email is optional.

## Choose a useful condition

Use a threshold appropriate to your metric and its units. For example, a percentage stored from 0 to 1 needs a different threshold from a percentage stored from 0 to 100. The alert name does not convert values.

Keep the data selection focused so unrelated measurements are not combined. Preview the query before enabling the rule. Previewing does not send notifications.

## Understand alert states

| State | Meaning |
| --- | --- |
| Normal | The condition is not met |
| Pending | The condition is met but is still within the waiting period |
| Firing | The condition has remained true long enough to trigger |
| No data | No usable values are available |
| Error | The data could not be evaluated |
| Paused | Automatic evaluation is disabled for this rule |

A recovery notification follows a firing alert when the value returns to normal. Missing data or an evaluation error does not count as recovery. A first normal evaluation does not produce a recovery notification.

## Manage a rule

Use the action menu to edit, pause, mute, or remove a rule, depending on your access. Pause stops automatic checks. Mute allows checks to continue while temporarily suppressing new notifications.

**Evaluate now** checks the rule immediately and may send notifications if it is enabled and unmuted. Changing its metric or condition starts a fresh evaluation of the updated rule.

Alerts continue running while the application is running, even when no dashboard is open. To test delivery, use controlled test data rather than changing live measurements.
