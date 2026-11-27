# Observed Docker installation

This package runs Observed from the Docker Hub image `DOCKERHUB_NAMESPACE/observed:VERSION`. It contains installation files only; application source and build tools are unnecessary. Install Docker Engine, Docker Compose v2.20+, and OpenSSL. For private images, first run `docker login` with an account that has pull access.

## PostgreSQL in a container

Run from this package's root:

```sh
sh docker/setup.sh
sh docker/compose.sh pull
sh docker/compose.sh up -d --wait
```

The setup command creates `.env.docker` once with unique secrets. This mode starts two containers: Observed and PostgreSQL. It stores PostgreSQL data in a named volume and creates a dedicated application database owner without superuser privileges.

## External PostgreSQL

Generate `.env.docker` with `sh docker/setup.sh`, then edit it:

```dotenv
OBSERVE_IMAGE=DOCKERHUB_NAMESPACE/observed:VERSION
DATABASE_URL=postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed
OBSERVE_SECRET_KEY=KEEP_THE_GENERATED_KEY
OBSERVE_TIMEZONE=UTC
```

Keep the generated secret key instead of copying the placeholder above. The database must exist and its application role must be able to create and migrate the `observe` schema. Percent-encode special characters in URL passwords. Supply connection/TLS options required by your provider. You can alternatively set `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`; a nonempty `DATABASE_URL` takes precedence.

```sh
sh docker/compose.sh --external pull
sh docker/compose.sh --external up -d --wait
```

This mode runs only Observed. It does not start PostgreSQL or copy data between database servers.

## Environment and ports

Edit `.env.docker` before starting. Optional settings include `OBSERVE_TIMEZONE` (UTC by default) and Google/Microsoft sign-in variables shown in `docker/.env.example`. Secrets are supplied at runtime, never built into the image. Keep the environment file private.

By default the app is available at `http://localhost:3000`. Change `OBSERVE_HTTP_PORT` for another host port or set `OBSERVE_BIND_ADDRESS=0.0.0.0` to accept connections from other machines. The container listens on port 3000. Domains, HTTPS, and any reverse proxy are managed outside this package.

Open `/sign-in` and create the first administrator. Add InfluxDB sources and SMTP accounts through Configuration. InfluxDB is external to this package. There is no default administrator password.

## Docker run with an existing database

Create a protected `runtime.env` file with `DATABASE_URL`, `OBSERVE_SECRET_KEY`, and any optional application variables. Then run:

```sh
docker run -d --name observed --restart unless-stopped \
  --init --add-host host.docker.internal:host-gateway \
  -p 127.0.0.1:3000:3000 \
  --env-file runtime.env \
  -e OBSERVE_TIMEZONE=Asia/Jakarta \
  DOCKERHUB_NAMESPACE/observed:VERSION
```

`-e` overrides the same variable from `--env-file`. PostgreSQL must already be reachable. For a separate PostgreSQL container, put both containers on the same user-defined network with `--network` and use its container name as `POSTGRES_HOST`. `localhost` inside Observed refers to the Observed container.

For a custom Compose file, use `image: DOCKERHUB_NAMESPACE/observed:VERSION` with `env_file: runtime.env` or an `environment` mapping. The provided Compose files use `--env-file .env.docker` for interpolation. Restarting alone does not load changed environment values; recreate the application container.

## Update and backup

Back up your database and preserve the matching `OBSERVE_SECRET_KEY` before upgrading. For container PostgreSQL:

```sh
sh docker/backup.sh backups/observed-before-update.dump
```

Change `OBSERVE_IMAGE` in `.env.docker` to the desired release, then repeat `pull` and `up -d --wait`. Use `--external` for deployments using external PostgreSQL. Back up external databases with your provider's tools. Do not change the PostgreSQL major version without a database upgrade.

`down` preserves database volumes; `down --volumes` deletes them. Changing a password in an environment file does not change an existing PostgreSQL role's password.

## Documentation and license

Full documentation: https://github.com/amti-solution/observed/tree/main/docs

Observed is proprietary software owned by AMTI. Use requires prior written permission. See `LICENSE`.
