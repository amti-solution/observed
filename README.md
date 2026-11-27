# Observed

Observed is a dashboard and monitoring application for visualizing data and receiving alerts.

Run Observed using Docker Compose with PostgreSQL included, or use `docker run` with an existing PostgreSQL database.

Docker image: **[amtisolustion/observed](https://hub.docker.com/r/amtisolustion/observed)**. Available for **Linux AMD64 and ARM64**.

## Requirements

- Docker Engine. Docker Compose v2.20 or later is also required for Compose installations.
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

Create an empty folder for your installation. Choose **one** of the following configurations and create the files shown in that folder. Nothing needs to be downloaded from the application repository.

### Option A: PostgreSQL included

This starts Observed and PostgreSQL in separate containers. Database data is stored in a persistent Docker volume.

**1. Create `.env`:**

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

Replace the three secret placeholders. Run `openssl rand -hex 32` separately for each database password and `openssl rand -base64 32` for the application key. Keep the application role named `observed`; the separate administrator role is `postgres`.

**2. Create `init-database.sh`:**

```sh
#!/bin/sh
set -eu

# The app owns its database but cannot create roles/databases or act as a superuser.
psql --set=ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  --set=app_user="$OBSERVE_DB_USER" --set=app_password="$OBSERVE_DB_PASSWORD" --set=app_database="$OBSERVE_DB_NAME" <<'SQL'
SELECT format('CREATE ROLE %I LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD %L', :'app_user', :'app_password') \gexec
SELECT format('ALTER DATABASE %I OWNER TO %I', :'app_database', :'app_user') \gexec
SQL
```

This initializes a dedicated application account without PostgreSQL superuser permissions. It runs only when the database volume is first created.

**3. Create `compose.yaml`:**

```yaml
name: observed

services:
  app:
    image: ${OBSERVE_IMAGE:-amtisolustion/observed:latest}
    restart: unless-stopped
    init: true
    ports:
      - '${OBSERVE_BIND_ADDRESS:-0.0.0.0}:${OBSERVE_HTTP_PORT:-3000}:3000'
    environment:
      POSTGRES_HOST: database
      POSTGRES_PORT: '5432'
      POSTGRES_DB: ${POSTGRES_DB:-observed}
      POSTGRES_USER: ${POSTGRES_USER:-observed}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
      OBSERVE_SECRET_KEY: ${OBSERVE_SECRET_KEY:?Set OBSERVE_SECRET_KEY in .env}
      OBSERVE_TIMEZONE: ${OBSERVE_TIMEZONE:-UTC}
    depends_on:
      database:
        condition: service_healthy
    extra_hosts:
      - 'host.docker.internal:host-gateway'

  database:
    image: postgres:18-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_DB: ${POSTGRES_DB:-observed}
      POSTGRES_PASSWORD: ${POSTGRES_ADMIN_PASSWORD:?Set POSTGRES_ADMIN_PASSWORD in .env}
      OBSERVE_DB_USER: ${POSTGRES_USER:-observed}
      OBSERVE_DB_PASSWORD: ${POSTGRES_PASSWORD:?Set POSTGRES_PASSWORD in .env}
      OBSERVE_DB_NAME: ${POSTGRES_DB:-observed}
    volumes:
      - postgres_data:/var/lib/postgresql
      - ./init-database.sh:/docker-entrypoint-initdb.d/observed.sh:ro
    healthcheck:
      test: ['CMD-SHELL', 'pg_isready -h 127.0.0.1 -U postgres -d "$$POSTGRES_DB"']
      interval: 5s
      timeout: 5s
      retries: 10
      start_period: 15s

volumes:
  postgres_data:
```

**4. Start Observed:**

```sh
docker compose pull
docker compose up -d --wait
```

Open **http://localhost:3000**, or use your server address and the port configured in `.env`.

### Option B: Existing PostgreSQL

This starts only Observed and connects it to your existing database. Use this example instead of Option A.

**1. Create `.env`:**

```dotenv
OBSERVE_IMAGE=amtisolustion/observed:latest
DATABASE_URL=postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
OBSERVE_TIMEZONE=UTC
OBSERVE_HTTP_PORT=3000
OBSERVE_BIND_ADDRESS=0.0.0.0
```

Replace the connection details and application key. For a new installation, generate a key with `openssl rand -base64 32`. When connecting to an existing Observed database, keep its existing key.

**2. Create `compose.yaml`:**

```yaml
name: observed

services:
  app:
    image: ${OBSERVE_IMAGE:-amtisolustion/observed:latest}
    restart: unless-stopped
    init: true
    env_file:
      - .env
    ports:
      - '${OBSERVE_BIND_ADDRESS:-0.0.0.0}:${OBSERVE_HTTP_PORT:-3000}:3000'
    extra_hosts:
      - 'host.docker.internal:host-gateway'
```

**3. Start Observed:**

```sh
docker compose pull
docker compose up -d --wait
```

No database container is started in this configuration.

## Configuration

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | Connection URL for existing PostgreSQL |
| `OBSERVE_SECRET_KEY` | Required application key; keep the same key for an existing installation |
| `OBSERVE_TIMEZONE` | Display time zone, such as `UTC` or `Asia/Jakarta`; defaults to UTC |
| `OBSERVE_IMAGE` | Image and version used by Docker Compose |
| `OBSERVE_HTTP_PORT` | Host port used by Docker Compose; defaults to 3000 |
| `OBSERVE_BIND_ADDRESS` | Host interface used by Compose; use `0.0.0.0` for remote access or `127.0.0.1` for local access |

For `docker run`, change `-p 3000:3000` to `-p 8003:3000`, for example, to use host port 8003. The application container listens on port 3000.

Instead of `DATABASE_URL`, you may supply `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. The URL takes precedence when both are supplied. Use the database's network address rather than `localhost` inside the application container. For PostgreSQL on the Docker host, the `docker run` example provides `host.docker.internal`.

The external database must already exist, and its account must be allowed to create and update Observed's tables. Percent-encode special characters in URL passwords and follow your database provider's connection requirements.

### Optional Google and Microsoft sign-in

After creating the first administrator, you can enable Google or Microsoft sign-in. Add the relevant variables to `observed.env` for `docker run`, or `.env` for Compose Option B:

```dotenv
OBSERVE_GOOGLE_ENABLED=false
OBSERVE_GOOGLE_CLIENT_ID=
OBSERVE_GOOGLE_CLIENT_SECRET=
OBSERVE_MICROSOFT_ENABLED=false
OBSERVE_MICROSOFT_CLIENT_ID=
OBSERVE_MICROSOFT_CLIENT_SECRET=
OBSERVE_MICROSOFT_TENANT_ID=
OBSERVE_OAUTH_ALLOW_SIGNUP=false
```

Set a provider's `ENABLED` value to `true` after entering its client credentials. Microsoft also needs your specific tenant ID. Set `OBSERVE_OAUTH_ALLOW_SIGNUP=true` if new provider users may create Viewer accounts; otherwise users must link the provider from their existing account's Profile.

For Compose Option A, add the variables under `app.environment` too, for example:

```yaml
      OBSERVE_GOOGLE_ENABLED: ${OBSERVE_GOOGLE_ENABLED:-false}
      OBSERVE_GOOGLE_CLIENT_ID: ${OBSERVE_GOOGLE_CLIENT_ID:-}
      OBSERVE_GOOGLE_CLIENT_SECRET: ${OBSERVE_GOOGLE_CLIENT_SECRET:-}
```

Register the matching callback URL with your provider:

- Google: `https://YOUR_DOMAIN/api/observe/auth/oauth/google/callback`
- Microsoft: `https://YOUR_DOMAIN/api/observe/auth/oauth/microsoft/callback`

Domains and HTTPS are configured through your external reverse proxy. Forward the public host and protocol so callbacks match the address users open in their browser.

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

For Compose, update `OBSERVE_IMAGE` in `.env`, then run `docker compose pull` and `docker compose up -d --wait` from your installation folder. Environment changes also require recreating the container; restarting alone does not apply new values.

Do not change the application key or delete the PostgreSQL volume during an update. **`docker compose down --volumes` deletes the container database data.**

## Check your installation

For Compose, run these commands from the folder containing `compose.yaml`:

```sh
docker compose ps
docker compose logs --tail=100 -f app
```

For `docker run`:

```sh
docker ps --filter name=observed
docker logs --tail=100 -f observed
```

If the application cannot connect to PostgreSQL, check the database address, credentials, and network access. Inside a container, `localhost` points to that container. Keep your existing database credentials and application key when recreating containers.

## Support

For installation assistance, contact [AMTI](https://amti.co.id/).

## License

Observed is proprietary software owned by AMTI. Use requires prior written permission from AMTI. The license is included in the application image.
