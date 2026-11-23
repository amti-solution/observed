# Import and export dashboards

Use JSON files to reuse or move dashboard configurations.

## Import a dashboard

1. Open **Dashboards → New dashboard → Import JSON**.
2. Upload a file or paste its contents.
3. Choose the data source and review any warnings.
4. Run the available data checks and fix reported issues.
5. Create the dashboard and review its values, units, legends, tables, and layout.

Observed accepts its own dashboard files and supported parts of classic Grafana dashboard files. Some features may need manual adjustment. Importing by a catalog ID or URL is not supported.

You need a configured data source before importing. A dashboard file does not include connection credentials, and connections may need to be reassigned when moving between installations.

## Check the result

Review the imported dashboard before relying on it. A successful import does not guarantee that every panel matches the original or returns data.

For empty panels, check the source, time range, filters, and queries. Use **Check panel data** or **Inspect data** to investigate. Unsupported visualizations or query features may need to be rebuilt.

## Export or edit a configuration

Choose **Export JSON** from the dashboard menu to download its configuration. **Dashboard settings → JSON** lets you edit the draft directly; save the dashboard after applying your changes.

Keep passwords and connection secrets out of queries and exported files. People who can view a dashboard may be able to read its queries.
