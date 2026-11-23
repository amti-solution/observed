# PM2 deployment

Use PM2 to keep a production Bun build running on a host with PostgreSQL. Start with the prerequisites and database/environment setup in [local installation](local.md). PM2 manages the application process; PostgreSQL runs separately.

## Install and start

Install Node.js, npm, and the Bun version declared in [package.json](../../package.json). Install PM2 under the same operating-system account that runs Observed:

```sh
npm install --global pm2
command -v bun
```

Bun must be available on PM2's PATH, including after a reboot. If it is installed outside that PATH, set `interpreter` in [ecosystem.config.cjs](../../ecosystem.config.cjs) to its absolute executable path.

From the repository root, with a configured `.env`:

```sh
bun install --frozen-lockfile
bun run build
chmod 600 .env
pm2 start ecosystem.config.cjs
curl --fail http://127.0.0.1:3000/api/health
pm2 status observed
```

The configuration runs `.output/server/index.mjs` with Bun in single-process fork mode. Its working directory is the repository root even when PM2 is invoked from elsewhere. Bun loads `.env` explicitly; do not copy credentials into the ecosystem file. `NODE_ENV` is set to `production`. Environment variables inherited from PM2 take precedence over `.env`; avoid stale exported database URLs, encryption keys, or listener settings.

The default port is 3000. Set `HOST` and `PORT` in `.env` if needed, for example `HOST=127.0.0.1` and `PORT=3000`. `NITRO_HOST` and `NITRO_PORT`, when set, take precedence. Database migrations run on first use, including the health probe. An online PM2 status alone does not establish application readiness; check `/api/health`.

## Restart and update

```sh
bun install --frozen-lockfile
bun run build
pm2 restart ecosystem.config.cjs --update-env
curl --fail http://127.0.0.1:3000/api/health
```

Use the same restart command after changing `.env`; Bun reads it on every new process start. Preserve `OBSERVE_SECRET_KEY` when updating an existing installation. A restart briefly interrupts requests, notification streams, and alert evaluation. Clients reconnect after the server returns. This configuration does not provide rolling releases or zero-downtime restarts.

PM2 automatically restarts crashes with exponential backoff starting at one second. Ten consecutive starts lasting less than ten seconds stop the restart loop; fix the error and restart the process. File watching is disabled so builds and environment edits do not trigger partial deployments. Keep one instance with this configuration; see [multiple-instance considerations](../operations/deployment.md#multiple-instances) before scaling.

## Logs and process commands

```sh
pm2 logs observed --lines 100
pm2 monit
pm2 stop observed
pm2 restart ecosystem.config.cjs --update-env
pm2 delete observed
```

Timestamped output is written to `logs/observed-out.log` and `logs/observed-error.log`, which Git ignores. Configure host log rotation for these files. Do not publish PM2 environment dumps or process snapshots; they may contain inherited secrets.

## Start after reboot

After the application is running successfully:

```sh
pm2 startup
```

Run the platform-specific command printed by PM2, then save the process list:

```sh
pm2 save
```

Run these commands as the deployment account. Ensure the generated service can find Node.js and Bun and can read the application directory and `.env`. Repeat the startup setup after changing the runtime installation path. Verify a reboot in the deployment environment; startup-service registration is host-specific.

The configuration follows the official [Bun PM2 guide](https://bun.sh/guides/ecosystem/pm2) and [PM2 ecosystem reference](https://pm2.keymetrics.io/docs/usage/application-declaration/).
