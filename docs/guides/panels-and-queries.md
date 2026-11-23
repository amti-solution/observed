# Panels and visualizations

Panels display the information within a dashboard. Each panel has its own data selection and appearance settings.

## Add or edit a panel

1. Open a dashboard and choose **Edit dashboard**.
2. Add a panel, or choose **Edit** from an existing panel's menu.
3. Select a data source and choose the measurements you want to display. Use the query builder where available, or enter a query.
4. Preview the result and check the selected time range.
5. Choose a visualization, title, units, and other display settings.
6. Apply the panel, then **Save** the dashboard.

You can combine multiple queries in a panel when you need to compare related metrics. Applying a panel updates the draft; saving the dashboard makes the change permanent.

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

Give charts enough space for labels and legends. Wide tables scroll within their panels. For a large number of series, filter the data or increase the panel size.

## Inspect results

Open the panel menu and choose **Inspect data** to review the query, results, and summary information. Use **Download CSV** when you need a copy of the displayed results.

If a panel is empty, check its time range, filters, source, and data selection. If the results are incomplete, use a shorter time range or summarize the data. Ask an administrator to check the connection if queries continue to fail.

Advanced query authors can use the [query reference](../reference/query-behavior.md).
