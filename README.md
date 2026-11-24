# Observed

Observed is a dashboard and monitoring application for exploring metrics, building custom visualizations, and staying informed through alerts.

Build dashboards with visualization panels, variables and filters, collapsible rows, drag-and-resize layouts, and kiosk mode. Alert rules monitor metric thresholds and deliver realtime in-app notifications and email notifications to multiple recipients

## Run with Docker

Install Docker Engine, Docker Compose v2.20+, and OpenSSL, then run from the repository root:

```sh
sh docker/setup.sh
sh docker/compose.sh up -d --build --wait
```

Open **http://localhost:3000/sign-in** and create the first administrator. Connect a data source after signing in.

## Documentation

Read the **[complete documentation](docs/README.md)** for user, developer, and AI coding agent guides. See the **[Docker guide](docs/installation/docker.md)** for deployment, ports, backups, and recovery.

## License

Observed's original code and documentation are proprietary to AMTI. Use requires prior written permission. See [LICENSE](LICENSE) and [third-party notices](THIRD_PARTY_NOTICES.md).
