# Panels and visualizations

Panels display the information within a dashboard. Each panel has its own data selection and appearance settings.

## Add or edit a panel

1. Open a dashboard and choose **Edit dashboard**.
2. Add a panel, or choose **Edit** from an existing panel's menu.
3. Select a data source and choose the measurements you want to display. Use the query builder where available, or enter a query.
4. Preview the result and check the selected time range.
5. Choose a visualization, title, units, and other display settings.
6. Apply the panel, then **Save** the dashboard.

You can combine multiple queries in a panel when you need to compare related metrics. Give each query a display name to make the results easier to identify. If the dashboard has a data source variable, you can select it from the source list. Applying a panel updates the draft; saving the dashboard makes the change permanent.

## Choose a visualization

| Visualization | Typical use |
| --- | --- |
| Time series / Area | Changes over time |
| Bar chart | Comparing values |
| Metric | A single summary value |
| Gauge / Bar gauge | A value within a chosen range |
| Pie chart | Proportions |
| Table | Detailed results |
| Text | Notes and context |

Use clear titles and units that match the data. Adjust colors, legends, decimals, and thresholds to make values easier to read. Display thresholds affect panel appearance; create an alert rule separately if you also want notifications.

Bar and area charts include zero in their automatic range. Set Min/Max to focus on a narrower range; drawing remains inside the plot. Dense bar charts reduce time labels to keep them readable.

Give charts enough space for labels and legends. Wide tables scroll within their panels. For a large number of series, filter the data or increase the panel size.

## Color thresholds

Choose **Colors and thresholds → By thresholds** to change colors based on the displayed value. Pick a base color, then add a starting value and color for each threshold.

For example, use green as the base, yellow starting at 60, and red starting at 80. Values below 60 stay green; values from 60 become yellow; values from 80 become red. To highlight low values instead, use red as the base and a green threshold at the minimum acceptable value.

Absolute mode uses the metric's actual value. Percentage mode uses its position within the configured Min/Max range. Fixed color ignores thresholds. Chart colors use the selected calculation for each series, rather than changing individual line segments.

## Customize the display

- **Metric display** controls the value/name, background color, and sparkline.
- **Legend and tooltip** controls placement, summary values, and which series a tooltip shows.
- **Graph and axes** controls line style, stacking, and axis labels.
- **Table display** controls headers, spacing, alignment, and colored cells.
- **Field settings** lets you hide, rename, reorder, or format individual fields, and assign chart fields to the right axis. Choose **Reset field** to remove its custom settings.
- **Panel layout** controls the panel's width and height within its row.

Preview updates as you change appearance settings. Apply the panel and save the dashboard to keep your changes. Closing without applying leaves the original panel unchanged.

## Inspect results

Open the panel menu and choose **Inspect data** to review the query, results, and summary information. Use **Download CSV** when you need a copy of the displayed results.

If a panel is empty, check its time range, filters, source, and data selection. If the results are incomplete, use a shorter time range or summarize the data. Ask an administrator to check the connection if queries continue to fail.

Advanced query authors can use the [query reference](../reference/query-behavior.md).
