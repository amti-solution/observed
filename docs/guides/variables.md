# Dashboard variables

Variables are reusable dashboard filters. They let you switch between devices, locations, metrics, or data sources without creating a separate dashboard for each choice.

## Add a variable

1. Open **Dashboard settings → Variables**.
2. Choose a short, unique name and a clear label.
3. Select how its choices are supplied: a fixed list, a query, typed text, a time interval, or a data source.
4. Set a default choice. Allow multiple selections or an All option when appropriate.
5. Use the variable in the relevant panel queries and save the dashboard.

For example, a Device variable could offer Device A, Device B, and Device C. Selecting another device updates panels that use that variable.

## Use dashboard filters

Variable controls appear below the dashboard toolbar. Choose a value, then review the panels with the selected time range. Not every variable allows multiple selections.

If a list is empty, check the source and any other filters it depends on. If a panel does not change, check that its query uses the variable.

Dashboard variables do not automatically apply to alert rules. Configure an alert's data selection separately.

For query syntax and supported formats, see the [query reference](../reference/query-behavior.md).
