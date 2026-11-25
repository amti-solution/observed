# Dashboards, layouts, rows, and kiosk

## Reading a dashboard

The toolbar shows the title/description, time range, manual refresh, and refresh interval. Variables appear in the dashboard content below the toolbar. Time ranges can be relative or absolute; absolute ranges need valid start/end times and cannot exceed 366 days.

Use panel menu → **Inspect data** to examine query results. **Check panel data** in the dashboard menu diagnoses variables and panels, distinguishing ready data, empty results, errors, and missing configuration.

## Editing

Creating/importing dashboards and adding new panels requires a configured data source. If none is configured, the source-dependent controls are disabled and a message explains the next step. A configured source still needs a working connection. Existing dashboards can still be read and edited, including settings, rows, and panel removal.

1. Choose **Edit dashboard** with Edit access.
2. Use **Add → Add panel** for a visualization or **Add → Add row** for a panel group.
3. On desktop, drag a panel by its header and resize it using the grid handle. Your layout is saved with the dashboard.
4. Use the panel menu to edit, duplicate, remove, or **Move to row**. In view mode the panel menu provides **Edit** to users with Edit access and **Inspect data** to all permitted readers. **Move to row** (when rows exist), **Duplicate**, and **Remove** appear only while editing the dashboard. Confirm **Remove** to update the draft, then **Save** the dashboard to persist removal. Cancel leaves the panel unchanged. Removing a panel does not delete the dashboard.
5. Use **Compact layout** in the edit menu to reduce layout gaps.
6. Choose **Save** to persist changes or **Discard** to abandon the draft.

Changes to panels, rows, filters, time settings, and appearance remain in the draft until you save.

On mobile, panels are presented in one column for readability. This presentation must not replace desktop coordinates. Use desktop for precise drag/resize, then verify charts with many series and wide tables on both viewport sizes.

## Collapsible rows

Rows group panels and collapse through their headings. In edit mode, row menus provide editing, ordering, and removal controls. Choose **Edit row → Row width** to use full width, half, a third, a quarter, or a complementary width. Set two consecutive rows to **Half width** to place them side by side on desktop. Rows keep their own panel layouts and collapse independently. On smaller screens, rows stack at full width without changing their saved desktop layout. Move panels between rows or to **No row**. Removing a row keeps its panels in the dashboard.

Collapsing a row in view mode is temporary. Saving row configuration in edit mode determines its initial state on future visits.

## Settings and versions

**Dashboard settings** contains **General**, **Variables**, **Versions**, and **JSON** tabs. General controls the name, short description, folder, and tags. [Variables](variables.md) are covered separately.

If another user saves changes while you are editing, review the latest version before saving again. Keep a copy of your changes so you can reapply them.

Versions contains previous snapshots, up to 100. Restoring a snapshot loads it into the draft; review and Save it. New dashboards have no previous snapshot until an update occurs. JSON changes are also applied to the draft before saving.

## Refresh

Options are **Off**, **Auto**, **5s**, **10s**, **30s**, **1m**, **5m**, **15m**, **30m**, **1h**, **2h**, and **1d**. Valid saved custom values such as 15 seconds may also appear for existing dashboards.

Auto chooses a refresh interval based on the selected time range. The panel timer pauses while the browser tab is hidden or the dashboard is being edited. Server alert evaluation is independent of dashboard refresh.

## Kiosk

Choose **Kiosk mode** or open a saved dashboard with `?kiosk=1`. The global sidebar/header are hidden, but the dashboard toolbar, variables, time range, refresh, and **Exit kiosk** remain available. Edit controls and action menus are hidden. Escape closes an active overlay first, or exits kiosk when no overlay is open. Kiosk still requires authentication and resource access; it is not a public link.

Dashboard times and absolute range inputs use the application time zone configured by the administrator, defaulting to UTC. The time range picker displays the active zone.
