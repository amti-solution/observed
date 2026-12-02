# Environment reference

Server environment is read by [configuration.ts](../../server/bootstrap/configuration.ts), authentication modules, and container startup scripts. Never expose credentials in frontend payloads. The configured display time zone is public. `OBSERVE_` is the technical configuration prefix retained for the Observed product.

## Application

| Variable | Default/behavior | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | Required | Application database URL using `postgresql://` or `postgres://` |
| `OBSERVE_TIMEZONE` | `UTC` when omitted or empty | IANA display time zone shared by dashboards, date inputs, history, notifications, and alert emails, for example `Asia/Jakarta` |
| `OBSERVE_SECRET_KEY` | Required | Base64 decoding to exactly 32 bytes; credential/MFA-secret encryption and JWT signing-key derivation |
| `OBSERVE_GOOGLE_ENABLED` | Only `true` enables it | Show and enable Google sign-in |
| `OBSERVE_GOOGLE_CLIENT_ID` | Empty | Google client ID |
| `OBSERVE_GOOGLE_CLIENT_SECRET` | Empty | Google client secret |
| `OBSERVE_MICROSOFT_ENABLED` | Only `true` enables it | Show and enable Microsoft sign-in |
| `OBSERVE_MICROSOFT_CLIENT_ID` | Empty | Microsoft client ID |
| `OBSERVE_MICROSOFT_CLIENT_SECRET` | Empty | Microsoft client secret |
| `OBSERVE_MICROSOFT_TENANT_ID` | Empty | Specific tenant UUID, not `common` or `organizations` |
| `OBSERVE_OAUTH_ALLOW_SIGNUP` | Only `true` enables it | Allow new OAuth identities to create Viewer accounts after administrator setup |
| `PORT` | `3000` | HTTP listening port for local development and the built server; set in `.env` for direct Bun or PM2 runs |
| `HOST` | Runtime setting | Server listener binding address |
| `NITRO_HOST`, `NITRO_PORT` | Runtime settings | Nitro listener; the container uses port 3000 |
| `NODE_ENV` | Runtime/build setting | Node-compatible runtime mode |

`OBSERVE_SETUP_TOKEN` and `MONITORING_SECRET_KEY` are not used by the current implementation. Preserve the encryption key throughout the lifetime of encrypted data; changing it without migrating credentials is not a supported rotation procedure.

## Daily file logging

| Variable | Default | Purpose |
| --- | --- | --- |
| `OBSERVE_LOG_ENABLED` | `false` | Enable daily JSON files only with `true` |
| `OBSERVE_LOG_DIR` | `./logs` for direct processes; `/app/logs` in the supplied Compose file | Writable log directory |
| `OBSERVE_LOG_LEVEL` | `info` | Minimum level: debug, info, warn, error |
| `OBSERVE_LOG_RETENTION_DAYS` | `30` | Retain current day plus preceding days; `0` keeps all files |

Daily filenames follow `OBSERVE_TIMEZONE`; record timestamps remain UTC. Disabled logging does not create files or perform retention. See [daily file logging](../operations/logging.md) for coverage, privacy, Docker volume setup, and Promtail configuration.

## Docker settings

The complete template is [.env.docker.example](../../.env.docker.example).

| Variable | Default | Purpose |
| --- | --- | --- |
| `COMPOSE_PROJECT_NAME` | `observed` | Stack name and volume namespace |
| `OBSERVE_IMAGE` | `amtisolustion/observed:latest` | Application image tag |
| `COMPOSE_PROFILES` | Empty in Compose; `postgres` in the example template | Enable bundled PostgreSQL with `postgres`; leave empty for an external database |
| `POSTGRES_DB` | `observed` | Application database |
| `POSTGRES_HOST` | `database` in the entrypoint | Database host when constructing the URL; the bundled service is named `database` |
| `POSTGRES_PORT` | `5432` in the entrypoint | Internal database port, not the host HTTP port |
| `POSTGRES_USER` | `observed` | Application role; created during container database initialization |
| `POSTGRES_PASSWORD` | Required for bundled PostgreSQL or connection fields | Application role password |
| `POSTGRES_ADMIN_PASSWORD` | Required only with bundled PostgreSQL | Separate database administrator password |
| `OBSERVE_HTTP_PORT` | `3000` | Published host port |
| `OBSERVE_BIND_ADDRESS` | `127.0.0.1` | Host interface |

The image entrypoint supports `DATABASE_URL_FILE`, `POSTGRES_PASSWORD_FILE`, `OBSERVE_SECRET_KEY_FILE`, `OBSERVE_GOOGLE_CLIENT_SECRET_FILE`, and `OBSERVE_MICROSOFT_CLIENT_SECRET_FILE`. Set the direct value or its `_FILE` variant, not both. Files must be readable by UID 1000. When not supplied directly, the container database URL is constructed from PostgreSQL variables with URL encoding. A direct `DATABASE_URL` takes precedence over those fields. Both connection styles work with `docker run` and the single Compose file. Use `COMPOSE_PROFILES=postgres` to run bundled PostgreSQL. Choose an interpolation file with `docker compose --env-file`; use `docker build --build-arg BUN_VERSION=VERSION` only when building an image from source.

## Testing

Testing variables (`TEST_DATABASE_URL`, `BROWSER_BASE_URL`, `BROWSER_EXECUTABLE`, `NOTIFICATION_TEST_DATABASE_URL`, `PERMISSION_TEST_DATABASE_URL`, `LOGGING_TEST_DIRECTORY`, `LOGGING_TEST_ENABLED`, and `DOCKER_TEST_*`) are documented in [testing](../development/testing.md). They are not production application settings.

Restart/recreate the application process after changing environment values. Editing an environment password does not automatically change an initialized PostgreSQL role's password.

For example, set `PORT=4000` in `.env`, then restart the direct Bun process or run `pm2 restart observed --update-env`. The application listens on `http://localhost:4000`. An inherited `NITRO_PORT` overrides `PORT` in the built server. Docker's published port uses `OBSERVE_HTTP_PORT` instead.

## Requests and alert evaluation

Domains/TLS are handled outside the application. Every request origin is accepted. Forwarded host, protocol, and client-address headers are trusted for OAuth callbacks, cookie attributes, and authentication throttling; no origin or proxy allowlist or environment configuration is provided. The alert scheduler always runs while the server is alive. Enable/pause is configured per rule in Alerts.

## Display time zone

Set `OBSERVE_TIMEZONE=Asia/Jakarta` for WIB or leave it unset for UTC. Use an IANA identifier such as `Asia/Makassar`, `Asia/Jayapura`, or `Europe/London`. Invalid identifiers are rejected with a configuration error. Restart the server (recreate the app container for Docker) and reload open browsers after changing it. This setting is read at runtime, so an image rebuild is unnecessary.

All users see the same configured zone, regardless of browser or container time zone. Absolute dashboard range inputs use this zone and convert to UTC for queries. Nonexistent local times during daylight saving transitions are rejected; repeated times use the earlier occurrence. Relative ranges and alert evaluation intervals retain their elapsed durations. Stored timestamps remain absolute instants; the setting does not reinterpret existing data. The explicit ISO timestamp panel unit continues to show UTC ISO timestamps.

## Query capacity

| Variable | Default | Allowed range |
| --- | --- | --- |
| `OBSERVE_QUERY_MAX_ROWS` | `50000` | 1,000–250,000 rows per query |
| `OBSERVE_QUERY_MAX_RESPONSE_MB` | `32` | 1–128 MiB per upstream query response |
| `OBSERVE_QUERY_TIMEOUT_SECONDS` | `30` | 5–120 seconds for fetching and reading the upstream response |

The application validates these values at startup. Unset or empty values use the defaults. Apply them through the process environment, Docker `-e`, or Compose; restart/recreate the application after changes. Larger limits increase concurrent memory and InfluxDB load. These settings affect InfluxDB queries, including alert and variable queries. Other remote services retain their own limits. No-data and threshold alerts reject truncated results.
