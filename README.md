# Observed

Observed is a dashboard and monitoring application for visualizing data and receiving alerts.

Run Observed using Docker Compose with PostgreSQL included, or use `docker run` with an existing PostgreSQL database.

Docker image: **[amtisolustion/observed](https://hub.docker.com/r/amtisolustion/observed)**.

## Requirements

- Docker Engine. Docker Compose is also required for Compose installations.
- An existing PostgreSQL database if you choose `docker run` or external database mode.

The examples use `amtisolustion/observed:latest`. Replace `latest` with a specific version to control which release is installed. If your installation uses a private repository, run `docker login` with an account that has pull access.

## Run with docker run

Use this option when PostgreSQL is already running and reachable from Docker.

Create a file named `observed.env`:

```dotenv
DATABASE_URL=postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
OBSERVE_TIMEZONE=UTC
```

Replace the database URL with your own connection details. Generate the application key once with:

```sh
openssl rand -base64 32
```

Copy the result into `OBSERVE_SECRET_KEY`, then run:

```sh
docker run -d \
  --name observed \
  --restart unless-stopped \
  --init \
  --add-host host.docker.internal:host-gateway \
  -p 3000:3000 \
  --env-file observed.env \
  amtisolustion/observed:latest
```

Open **http://localhost:3000**, or `http://YOUR_SERVER_IP:3000` from another machine.

Environment settings can also be supplied directly with `-e`:

```sh
docker run -d \
  --name observed \
  --restart unless-stopped \
  -p 3000:3000 \
  -e DATABASE_URL='postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed' \
  -e OBSERVE_SECRET_KEY='YOUR_32_BYTE_BASE64_KEY' \
  -e OBSERVE_TIMEZONE=Asia/Jakarta \
  amtisolustion/observed:latest
```

Use your generated key in either example. Choose one method to create the container. To change environment values later, remove and recreate the application container with the updated settings. The database and its data remain on your PostgreSQL server.

## Run with Docker Compose

Download and extract the Observed Docker installation package. Run the commands below from the extracted folder, where `compose.yaml` is located. No application source or build tools are required.

### PostgreSQL included

This option runs Observed and PostgreSQL in separate containers, with database data stored in a persistent Docker volume. Keep `compose.yaml`, `compose.postgres.yaml`, and `docker/init-database.sh` together as provided in the installation package.

Create a file named `.env`:

```dotenv
OBSERVE_IMAGE=amtisolustion/observed:latest
POSTGRES_DB=observed
POSTGRES_USER=observed
POSTGRES_PASSWORD=YOUR_DATABASE_PASSWORD
POSTGRES_ADMIN_PASSWORD=YOUR_SEPARATE_ADMIN_PASSWORD
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
OBSERVE_TIMEZONE=UTC
OBSERVE_HTTP_PORT=3000
OBSERVE_BIND_ADDRESS=0.0.0.0
```

Replace the three secret placeholders. Run `openssl rand -hex 32` separately for each database password and `openssl rand -base64 32` for the application key.

Start the application and database:

```sh
docker compose --env-file .env -f compose.yaml -f compose.postgres.yaml pull
docker compose --env-file .env -f compose.yaml -f compose.postgres.yaml up -d --wait
```

### Use existing PostgreSQL

Use the supplied `compose.yaml` on its own. Create `.env` with:

```dotenv
OBSERVE_IMAGE=amtisolustion/observed:latest
DATABASE_URL=postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
OBSERVE_TIMEZONE=UTC
OBSERVE_HTTP_PORT=3000
OBSERVE_BIND_ADDRESS=0.0.0.0
```

Replace the example connection details and key, then run:

```sh
docker compose --env-file .env -f compose.yaml pull
docker compose --env-file .env -f compose.yaml up -d --wait
```

This starts Observed only. Your existing database remains separate.

## Configuration

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Connection URL for existing PostgreSQL |
| `OBSERVE_SECRET_KEY` | Required application key; keep the same key for an existing installation |
| `OBSERVE_TIMEZONE` | Display time zone, such as `UTC` or `Asia/Jakarta`; defaults to UTC |
| `OBSERVE_IMAGE` | Image and version used by the supplied Compose files |
| `OBSERVE_HTTP_PORT` | Host port used by the supplied Compose files; defaults to 3000 |
| `OBSERVE_BIND_ADDRESS` | Host interface used by Compose; use `0.0.0.0` for remote access or `127.0.0.1` for local access |

For `docker run`, change `-p 3000:3000` to `-p 8003:3000`, for example, to use host port 8003. The application container listens on port 3000.

Instead of `DATABASE_URL`, you may supply `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. The URL takes precedence when both are supplied. Use the database's network address rather than `localhost` inside the application container. For PostgreSQL on the Docker host, the `docker run` example provides `host.docker.internal`.

The external database must already exist, and its account must be allowed to create and update Observed's tables. Percent-encode special characters in URL passwords and follow your database provider's connection requirements.

Google and Microsoft sign-in are optional and can be configured through environment variables. See [all environment settings](docs/configuration/environment.md). Domains and HTTPS are configured through your external reverse proxy.

## First sign-in

Open the application address and create the first administrator account. There is no default username or password.

Add data sources in **Configuration**, then create your dashboards and alert rules. In-app notifications are automatic. Add an SMTP account if you want email notifications. InfluxDB is connected separately and is not included in the installation.

## Update

Back up your database and keep its matching `OBSERVE_SECRET_KEY` before updating. Choose the image version you want to install.

For `docker run`, pull the image, stop and remove the application container, then run the same creation command with the new image version and the existing configuration:

```sh
docker pull amtisolustion/observed:latest
docker stop observed
docker rm observed
```

For Compose, update `OBSERVE_IMAGE` in `.env`, then repeat the `pull` and `up -d --wait` commands for your database mode. Environment changes also require recreating the container; restarting alone does not apply new values.

Do not change the application key or delete the PostgreSQL volume during an update. **`docker compose down --volumes` deletes the container database data.**

## Documentation

See the [user guides](docs/README.md), [Docker guide](docs/installation/docker.md), and [troubleshooting](docs/operations/troubleshooting.md) for more help.

## License

Observed is proprietary software owned by AMTI. Use requires prior written permission from AMTI. See [LICENSE](LICENSE).
