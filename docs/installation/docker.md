# Running with Docker

Observed supports PostgreSQL in a separate container or an existing PostgreSQL server. The same application image supports both modes. The host needs Docker Engine and Docker Compose v2.20+; OpenSSL is used by the optional setup helper. Bun, Node.js, and PostgreSQL do not need to be installed on the host.

## Choose a database mode

| Mode | Compose files | What starts |
| --- | --- | --- |
| Existing PostgreSQL | `compose.yaml` | Observed only |
| Container PostgreSQL | `compose.yaml` + `compose.postgres.yaml` | Observed and PostgreSQL with a persistent volume |
| Build from source | Add `compose.build.yaml` to either mode | Builds the same application image locally |

The shell helper defaults to container PostgreSQL. Its `--external` option selects the application-only configuration. Database selection is a deployment choice, not a setting that needs to be built into the image.

## Build locally with container PostgreSQL

From the repository root, run the commands below. For a development-only image name, set `OBSERVE_IMAGE=observed:local` in `.env.docker` after setup:

```sh
sh docker/setup.sh
sh docker/compose.sh up -d --build --wait
sh docker/compose.sh ps
```

The setup helper generates `.env.docker` with separate application/administrator database passwords, a unique 32-byte encryption key, and file permissions 0600. It never replaces an existing file. The development `.env` is separate and is not copied into the image.

Open **http://localhost:3000/sign-in** and create the first administrator. There is no default account or password. Migrations run automatically; administrator setup cannot be repeated after completion.

The equivalent explicit Compose command is:

```sh
docker compose --env-file .env.docker \
  -f compose.yaml -f compose.postgres.yaml -f compose.build.yaml \
  up -d --build --wait
```

The PostgreSQL overlay deliberately selects its internal database service, overriding any external `DATABASE_URL`, host, or port from the base configuration. Its initialization script creates a database-owning application role that is not a superuser. PostgreSQL remains a separate container, never a process inside the Observed application container.

## Use existing PostgreSQL

Create an environment file, for example `.env.docker`, with:

```dotenv
OBSERVE_IMAGE=amtisolustion/observed:1.0.0
DATABASE_URL=postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed
OBSERVE_SECRET_KEY=YOUR_32_BYTE_BASE64_KEY
OBSERVE_TIMEZONE=Asia/Jakarta
OBSERVE_HTTP_PORT=3000
OBSERVE_BIND_ADDRESS=127.0.0.1
```

Generate the key with `openssl rand -base64 32`. Replace the example database address and password with your own values; percent-encode special characters in URL credentials. The database must already exist, and its application role needs ownership or equivalent permissions to create and migrate the `observe` schema. Follow your database provider's TLS requirements; include its required connection options in `DATABASE_URL`.

For a local source build, set `OBSERVE_IMAGE=observed:local` before running:

```sh
sh docker/compose.sh --external up -d --build --wait
```

For an existing image:

```sh
sh docker/compose.sh --external up -d --wait
```

Or use Compose directly:

```sh
docker compose --env-file .env.docker -f compose.yaml up -d --wait
```

This configuration has no database service, database volume, initialization script, administrator password requirement, or database health dependency. It does not copy or migrate data from a previous database; back up and move data separately when changing database servers.

Instead of a URL, set `POSTGRES_HOST`, `POSTGRES_PORT`, `POSTGRES_DB`, `POSTGRES_USER`, and `POSTGRES_PASSWORD`. A nonempty `DATABASE_URL` takes precedence over these separate connection fields. For PostgreSQL on the Docker host, use `host.docker.internal`; Compose includes the Linux host-gateway mapping. Inside a container, `127.0.0.1` refers to that container.

## Use a published image

The configured Docker Hub repository is `amtisolustion/observed`. Set `OBSERVE_IMAGE` to an available release version, such as `amtisolustion/observed:1.0.0`, after that version is published. `observed:local` is a local development tag; these examples do not imply a published Docker Hub image exists.

For container PostgreSQL, distribute `compose.yaml`, `compose.postgres.yaml`, and `docker/init-database.sh` alongside your environment file. The optional setup and Compose helpers can be distributed as installation scripts. Runtime installations do not need the source tree, Dockerfile, or `compose.build.yaml`.

```sh
docker compose --env-file .env.docker \
  -f compose.yaml -f compose.postgres.yaml pull

docker compose --env-file .env.docker \
  -f compose.yaml -f compose.postgres.yaml up -d --wait
```

For existing PostgreSQL, distribute only `compose.yaml` and environment configuration:

```sh
docker compose --env-file .env.docker -f compose.yaml pull
docker compose --env-file .env.docker -f compose.yaml up -d --wait
```

## Use docker run

Create a `runtime.env` file with `DATABASE_URL`, `OBSERVE_SECRET_KEY`, and any optional application settings from the [environment reference](../configuration/environment.md), then run:

```sh
docker run -d --name observed --restart unless-stopped \
  --init --add-host host.docker.internal:host-gateway \
  -p 127.0.0.1:3000:3000 \
  --env-file runtime.env \
  amtisolustion/observed:1.0.0
```

Use a version that has been published to Docker Hub. PostgreSQL must be reachable from the container. It may be a remote server, a host service, or a separate PostgreSQL container on the same Docker network. For a container database, create/join a user-defined network and use the PostgreSQL container's network name as the database host. `docker run` does not start PostgreSQL automatically.

All application environment settings can also be supplied directly:

```sh
docker run -d --name observed --restart unless-stopped \
  -p 127.0.0.1:3000:3000 \
  -e DATABASE_URL='postgresql://observed:YOUR_ENCODED_PASSWORD@db.example.com:5432/observed' \
  -e OBSERVE_SECRET_KEY='YOUR_32_BYTE_BASE64_KEY' \
  -e OBSERVE_TIMEZONE=Asia/Jakarta \
  amtisolustion/observed:1.0.0
```

For deployments, use a protected environment file or mounted secret files instead of putting real secrets in command history. Compose uses the same variables through its `environment` mapping or interpolation from `--env-file`; an environment file for Compose interpolation is not automatically an application env-file. A custom Compose service can alternatively use `env_file: runtime.env`. No image rebuild is needed when environment settings change; recreate the container to apply them.

The entrypoint supports the documented `_FILE` secret variables. Mount the referenced files read-only and make them readable by the non-root `bun` user (UID 1000). The Compose base passes these variables through; file mounts belong in your deployment-specific override.

## Ports, sources, and authentication

By default Compose publishes `127.0.0.1:3000`. Set `OBSERVE_BIND_ADDRESS=0.0.0.0` for access from other machines or change `OBSERVE_HTTP_PORT` for a different host port. The application container listens on port 3000; `docker run -p HOST_PORT:3000` sets the same host mapping directly.

Domains and TLS are handled outside the application. Preserve the public host and scheme so OAuth callbacks and cookies match the browser address. Google/Microsoft sign-in settings can be supplied through environment variables in either mode.

InfluxDB is not bundled. Add reachable sources through Configuration. For a host InfluxDB service, use `http://host.docker.internal:8086` with the host-gateway mapping. SMTP accounts are configured in the UI. The alert scheduler always runs; pause individual rules through Alerts.

## Persistence, backup, and updates

The runtime uses a non-root user and includes a healthcheck. The Compose base adds a read-only filesystem, temporary `/tmp`, dropped capabilities, log rotation, and restart handling. Container PostgreSQL stores its data in `postgres_data` at `/var/lib/postgresql`; it does not publish a host port.

For container PostgreSQL:

```sh
sh docker/backup.sh backups/observed-before-update.dump
sh docker/compose.sh pull
sh docker/compose.sh up -d --wait
```

Use `--external` for application-only helper operations, including `logs`, `stop`, `up`, and `down`. For external databases, use your database provider's backup/restore tools; `docker/backup.sh` targets only container PostgreSQL. See [backup and recovery](../operations/backup-and-recovery.md).

Keep `OBSERVE_SECRET_KEY` with database backups and preserve it during updates. `down` preserves container database volumes; `down --volumes` deletes them. Do not change the PostgreSQL major version on an existing volume without a database upgrade. Editing environment passwords does not rotate existing database credentials.

For a source checkout, add `--build` when updating local code. The shell helper automatically includes `compose.build.yaml` for the `build` command or `--build` option. For another environment file:

```sh
OBSERVE_ENV_FILE=/absolute/path/observed.env sh docker/compose.sh --external up -d --wait
```

See [troubleshooting](../operations/troubleshooting.md) for startup and network errors.

## Publish to Docker Hub

Create the Docker Hub repository `amtisolustion/observed` with the intended public/private visibility. In GitHub repository **Settings → Secrets and variables → Actions**, configure:

| Kind | Name | Value |
| --- | --- | --- |
| Secret | `DOCKERHUB_TOKEN` | Docker Hub access token authorized to push to the repository |
| Variable | `DOCKERHUB_USERNAME` | Docker Hub login owning the token; defaults to `amtisolustion` |
| Variable | `DOCKERHUB_NAMESPACE` | Optional organization/account namespace; defaults to `amtisolustion` |
| Variable | `DOCKERHUB_REPOSITORY` | Optional image repository name; defaults to `observed` |

The [publish workflow](../../.github/workflows/docker-publish.yml) runs when a GitHub release is published, or manually with an existing release tag. Use tags such as `v1.0.0` or `v1.0.0-rc.1`. The tag must include the distribution workflow and scripts. Verification installs locked dependencies, checks code/docs, and tests all database deployment modes against disposable databases. Publishing checks out the exact verified commit and builds `linux/amd64` and `linux/arm64` images. It publishes `amtisolustion/observed:1.0.0` for `v1.0.0`. Stable releases also update `latest`; prerelease tags/releases do not.

The workflow produces an artifact named `observed-docker-VERSION` containing `observed-docker.tar.gz`. Download it from the successful workflow run and distribute the archive to clients. The extracted `observed` folder contains version-pinned Compose files, a setup template and helpers, a standalone installation guide, and the license. It excludes application source, local credentials, and build configuration. Private images require `docker login` with pull access on the client machine.

You can generate the same installation package locally, without publishing anything:

```sh
bun run release:docker amtisolustion/observed:1.0.0 dist/observed-docker.tar.gz
```

The generator refuses to replace an existing archive. Choose an image tag that is actually available before distributing the package. Workflow configuration alone does not create the Docker Hub repository, provision GitHub secrets, or publish an image from a local checkout. Updating `latest` follows the stable release selected for publishing; use explicit version tags for controlled client updates.

## Release build contents

The image uses minified frontend/backend application bundles. The build disables source map generation and removes map artifacts/debug references from its output before the runtime stage copies it. Verification is automatic during image build. This limits debug information shipped to clients; it does not make JavaScript impossible to extract or inspect. See the [security guide](../security.md#release-output-and-code-visibility).

## Docker Hub Overview

The [Overview workflow](../../.github/workflows/dockerhub-overview.yml) synchronizes the customer README to the Docker Hub repository description when README changes are pushed to `main`, or when run manually. It updates documentation only; image publication still requires a release or manual tagged publish. The default repository is `amtisolustion/observed`, using the same Docker Hub username, namespace, repository variables, and `DOCKERHUB_TOKEN` secret. Description updates require the token permissions supported by Docker Hub's metadata API (the description action documents a read/write/delete PAT), and organization repositories require an administrator account. The README's relative links are expanded to GitHub URLs; private GitHub documentation remains restricted to authorized repository readers.
