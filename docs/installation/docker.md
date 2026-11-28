# Running with Docker

For production installation from Docker Hub, follow the root [README](../../README.md). It includes the complete Compose file and environment examples, so Docker Hub readers can deploy without downloading files from GitHub. It covers `docker run`, Compose, configuration, first sign-in, logs, updates, and backups. No application source or build tools are required by image consumers.

## Deployment files

| File | Purpose |
| --- | --- |
| `compose.yaml` | Application plus optional PostgreSQL service, initialization, health checks, and persistence |
| `.env.docker.example` | Settings template; copy it to a private `.env.docker` |
| `Dockerfile` | Build the application image from a source checkout; not needed for image installation |

There are no Compose overlays or setup/Compose/backup wrapper scripts. Database initialization is an inline Compose config, so an image installation needs only the Compose file and an environment file. Docker Compose 2.23.1+ is required for inline configs. See Docker's [configs reference](https://docs.docker.com/reference/compose-file/configs/) and [profiles guide](https://docs.docker.com/compose/how-tos/profiles/).

Set `COMPOSE_PROFILES=postgres` for bundled PostgreSQL. Leave it empty and set `DATABASE_URL` for an external database. The optional database dependency waits for the bundled service when enabled; Compose may warn about the disabled dependency in external mode. No database administrator password is required in external mode.

```sh
docker compose --env-file .env.docker up -d --wait
```

The bundled database initializes a dedicated application role without superuser, role-creation, or database-creation privileges. Its administrator password is separate. PostgreSQL is not published on a host port. Data persists in `postgres_data`, namespaced by `COMPOSE_PROJECT_NAME`. Use a non-admin application username, not `postgres`.

Both modes use the same image and migration logic. A nonempty `DATABASE_URL` takes precedence over connection fields; enabling a profile does not silently override an external URL or transfer data. Keep the same project name, database credentials, and encryption key when recreating an existing deployment.

## Build from a source checkout

Developers can build the same production image directly without an extra Compose file:

```sh
docker build --tag observed:local .
```

Set `OBSERVE_IMAGE=observed:local` in your test environment file, then use Compose normally. To use another Bun version, pass `--build-arg BUN_VERSION=VERSION` explicitly to `docker build`. Image builds exclude local environment files, source maps, and development tooling from the final runtime. The minimal Alpine runtime includes LICENSE and NOTICE, applies available distribution security updates during the runtime build stage, and runs as the non-root Bun user. To refresh distribution patches in a local rebuild, use `docker build --pull --no-cache-filter runtime --tag observed:local .`.

## Environment and networking

The Compose file explicitly maps application settings from its interpolation environment. Export variables in the shell or use `--env-file`; a shell value takes precedence. `docker run` supports `--env-file` and `-e`, with `-e` taking precedence. Custom Compose deployments may use `environment` or service `env_file` directly. See the [environment reference](../configuration/environment.md).

The application listens on port 3000 inside the image. Compose publishes `OBSERVE_BIND_ADDRESS:OBSERVE_HTTP_PORT:3000`, defaulting to `127.0.0.1:3000:3000`. Use `0.0.0.0` for direct remote access. Domains, TLS, and reverse proxies are external infrastructure.

The image supports secret-file variants for the database URL/password, application key, and OAuth client secrets. Mount files readable by UID 1000 and set the corresponding `_FILE` variable. Never set both variants for one secret. The image runs as a non-root user; Compose uses a read-only filesystem, temporary `/tmp`, dropped capabilities, and bounded logs.

InfluxDB and SMTP remain external connections configured in the application. A container's `localhost` is not the host machine. Use `host.docker.internal` for a host database or join a user-defined network to reach another container.

## Updates and recovery

Pull and recreate the application with the selected image version. Back up the database and matching encryption key first; migrations may prevent a simple downgrade. Keep PostgreSQL's major version stable during application updates. Environment edits also require container recreation.

Use native `docker compose exec` commands for [backup and recovery](../operations/backup-and-recovery.md). `down` preserves the database volume; `down --volumes` deletes it. Editing passwords in an environment file does not alter passwords in an already initialized database.

When changing from bundled PostgreSQL to an external server, restore a backup into the destination first, retain the encryption key, update the URL/profile, and verify the new deployment before retiring the previous database. Changing only the profile is not a data migration.

## Installation archive

`bun run release:docker amtisolustion/observed:VERSION OUTPUT.tar.gz` creates a local installation archive containing five files: `compose.yaml`, `.env.docker.example`, `README.md`, `LICENSE`, and `NOTICE`. The image tag is pinned in the settings template and README. Source, Dockerfile, local secrets, and build dependencies are excluded.

The publish workflow builds and pushes AMD64/ARM64 images only for a published release or a manually selected existing release tag. README changes on `main` update the Docker Hub Overview separately. Do not assume a code push publishes an image. See the [development guide](../development/contributing.md).
