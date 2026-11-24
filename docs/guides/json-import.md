# Import and export dashboards

Use JSON files to reuse or move dashboard configurations.

## Import a dashboard

1. Open **Dashboards → New dashboard → Import JSON**.
2. Upload a file or paste its contents.
3. Choose a default data source for references that do not exist in this installation, then preview the dashboard. Existing local connections are retained.
4. Review **Variable sources** and **Panel sources**. Choose a local source or a source variable for each connection. Run **Test dashboard queries** and fix reported issues.
5. Create the dashboard and review its values, units, legends, tables, and layout.

Observed accepts its own dashboard files and supported parts of classic Grafana dashboard files. Some features may need manual adjustment. Importing by a catalog ID or URL is not supported.

You need a configured data source before importing. A dashboard file does not include connection credentials, and connections may need to be reassigned when moving between installations.

Preview does not run metric queries or save a dashboard. Query checks run when you test the dashboard or import it. Invalid mappings and failed queries identify the panel or variable that needs attention. Empty results are shown separately from query failures.

Source variables control the panels and query variables linked to them. You can choose a fixed source for a query variable when it should use a different connection. Changing a mapping or query clears the previous check result so it cannot be mistaken for a check of the new settings.

Image panels, their fit/alternative text settings, and uploaded images are retained in Observed JSON exports. Linked images keep their original URLs.

Value mappings are kept in Observed JSON exports. Supported Grafana files also bring across exact-value, range, and null mappings, including rules for individual fields. Review import warnings for unsupported rules such as regular expressions. See [value mappings](panels-and-queries.md#value-mappings) for display settings.

## Check the result

Review the imported dashboard before relying on it. A successful import does not guarantee that every panel matches the original or returns data.

For empty panels, check the source, time range, filters, and queries. Use **Check panel data** or **Inspect data** to investigate. Unsupported visualizations or query features may need to be rebuilt.

## Export or edit a configuration

Choose **Export JSON** from the dashboard menu to download its configuration. **Dashboard settings → JSON** lets you edit the draft directly; save the dashboard after applying your changes.

Keep passwords and connection secrets out of queries and exported files. People who can view a dashboard may be able to read its queries.
