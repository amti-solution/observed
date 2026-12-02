# Testing and quality checks

Run from the repository root after installing dependencies and preparing Nuxt. Do not use an active application database. Report checks skipped for missing dependencies/environment as skipped, not passed.

## Core checks

```sh
bun run audit:dependencies
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run docs:check
bun run audit:architecture --inventory
bun run build
```

Lint covers semantic UI and Tailwind rules. Typecheck verifies Nuxt/TypeScript contracts. Unit tests cover auth/permissions, layout/refresh/import, queries, services, transport, container environment, health, and notifications. Build verifies deployable output. The architecture audit checks static dependencies/reachability and prohibited inline notifications; it does not prove all runtime behavior correct.

The architecture audit enumerates source files through Node's filesystem API and does not require ripgrep or another system search utility on CI runners.

`docs:check` validates local Markdown links, schema examples, environment templates, and endpoint coverage. Regenerate the inventory when runtime source changes. Historical test counts are not permanent requirements.

## Production build audit

```sh
bun run test:production
```

Requires Docker, Bun, Node.js, and Chrome as described below. The runner builds the application and starts the built Bun server, rather than a Nuxt development server. It creates a dedicated PostgreSQL container with random credentials and separate databases ending in `_test` for sequential PostgreSQL integration tests, browser fixtures, permissions/forms, and notifications. Server processes run in a temporary directory with generated configuration. The runner removes its own processes, container, and temporary files afterward; it does not connect to the configured application database.

The suite exercises desktop/mobile layouts and editor flows through HTTP and HTTPS browser origins, including HTTP domains where `crypto.randomUUID` is unavailable. Panel creation, query preview, duplication, row creation, dashboard save/reload, reopening the editor, and canceling/confirming persistent panel removal must work without runtime errors or false unsaved-change prompts. Empty Overview content is checked without create buttons or missing-source notices. Resource delete confirmations are checked at desktop/mobile widths, and bundled notification icons must render without external icon requests.

Live checks use real authentication, permissions, database persistence, and a local simulated InfluxDB server. They cover source and SMTP account forms, connection verification, JSON import, paused alert preview/save, session revocation, multi-recipient firing/recovery emails, and inbox events. SMTP credentials are synthetic and firing/recovery emails are captured by a local SMTP server without forwarding external mail. Google/Microsoft provider callbacks and operating-system PM2 startup are not validated by this runner.

## PostgreSQL integration

Create an isolated database whose name ends in `_test` and point `TEST_DATABASE_URL` at it. Integration files DROP/recreate the `observe` schema. The suffix is a guard, not a substitute for selecting the correct database.

Run files sequentially when sharing a database to avoid schema-reset races:

```sh
export TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_test'
(
  set -e
  for spec in tests/integration/*.test.ts; do
    bun test --timeout 30000 --tsconfig-override .nuxt/tsconfig.server.json "$spec"
  done
)
```

The `set -e` subshell propagates failures. `test:integration` is also available, but do not run mutually destructive schema-reset files concurrently on one database. Coverage includes one-time setup, refresh/sessions, resource persistence/revisions, encryption, grants, atomic notifications, and per-user pop-up preferences/migration. For temporary Docker PostgreSQL, wait for its final TCP listener rather than only the initialization server's Unix socket.

## Fixture browser tests

Run the application server, for example on port 3000. Playwright-core uses installed Chrome: macOS Chrome detection, `BROWSER_EXECUTABLE` for an explicit executable, or the installed `chrome` channel. It does not download a browser automatically.

```sh
BROWSER_BASE_URL=http://localhost:3000 \
  node --test --test-concurrency=1 tests/browser/*.test.mjs
```

The request-policy test makes direct HTTP calls with foreign, null, and missing origins, checks CORS preflights, and confirms protected endpoints still require authentication. It uses invalid sign-in payloads and does not create accounts or send notifications.

Import regression coverage uses foreign source IDs on panels and query variables, multiple local sources, explicit variable bindings, named failures, stale diagnostic invalidation, and native JSON validation. Dense bar tests use large readings and explicit bounds to check plot clipping and readable time labels.

Email template browser coverage renders synthetic firing/recovery/example, minimal, and long-content messages offline at 320, 360, 640, 1024, and 1440 px. It checks the centered 640 px card, compact value/threshold grouping, shared geometry/typography, wrapping, optional sections, the logo URL and blocked-image fallback, and the placement of the personalized delivery footer outside the card. Only the logo request is permitted; tests intercept it locally. The SMTP unit capture server separately checks multipart HTML/text delivery without forwarding mail.

Image panel coverage checks URL/base64/signature/size validation, native JSON round trips, source-free diagnostics, URL preview, upload persistence, and desktop/mobile fit without metric queries.

Value mapping coverage checks exact/range/null precedence, field inheritance, raw-value calculations, native JSON round trips, Grafana conversion warnings, preview colors, validation, persistence, and mobile overflow.

Panel editor coverage includes threshold boundaries, metric/table options, field overrides, validation, persistence, and half-width row placement with mobile stacking.

Most browser tests mock APIs and check auth layout, identity, sidebar activation, rows, kiosk, responsive drag/resize, refresh, dialogs, visualizations, and alert pop-up preferences. Overview coverage includes permission-filtered counts, paused rules, no-source onboarding, load failures, long names at viewport widths from 320 to 1920 px, and opening both editors through Quick access on desktop and mobile. Source prerequisite coverage checks Admin/Editor notices, disabled creation without a configured source, direct dashboard editor controls, delayed import opening, and source fetch errors without misleading empty-source messages. Temporary screenshots go to `/tmp`, not committed artifacts.

## Live browser tests: permissions and inbox

Opt-in permission/form and notification tests use `PERMISSION_TEST_DATABASE_URL` and `NOTIFICATION_TEST_DATABASE_URL`. Their database must end in `_test` and match the application's DATABASE_URL at BROWSER_BASE_URL. Use a valid test key and simulated sources. Scheduling is also active in tests; keep rules paused outside controlled evaluation steps, or use a long interval after the initial manual evaluation.

```sh
BROWSER_BASE_URL=http://127.0.0.1:3001 \
PERMISSION_TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_browser_test' \
NOTIFICATION_TEST_DATABASE_URL='postgresql://TEST_USER:TEST_PASSWORD@127.0.0.1:5432/observed_browser_test' \
node --test --test-concurrency=1 \
  tests/browser/permissions.test.mjs tests/browser/production-forms.test.mjs \
  tests/browser/alert-notifications.test.mjs
```

The permissions test also verifies Overview counts for Admin, Editor, and Viewer against the real API/database, and opens both creation editors through Quick access.

These tests initialize/sign in the fixture account `notifications@example.test` using test credentials in source, create accounts/resources, insert events, and may TRUNCATE notifications. Start with a fresh QA database to avoid conflicting administrator credentials. Metric data comes from a simulated server, not production InfluxDB/email. Never target an active deployment merely to obtain a screenshot.

## Docker runtime

The test host needs development dependencies, Node.js, and Chrome in addition to Docker. Create an isolated environment/stack:

Copy `.env.docker.example` to `/tmp/observed-smoke.env` and fill it with newly generated test passwords and a test key. Set `COMPOSE_PROJECT_NAME=observed-smoke`, `COMPOSE_PROFILES=postgres`, `OBSERVE_IMAGE=observed:smoke`, and `OBSERVE_HTTP_PORT=3113`. Do not reuse an active installation's settings.

```sh
docker build -t observed:smoke .
docker compose --env-file /tmp/observed-smoke.env up -d --wait
DOCKER_TEST_URL=http://127.0.0.1:3113 \
DOCKER_TEST_PROJECT=observed-smoke \
DOCKER_TEST_ENV_FILE=/tmp/observed-smoke.env \
node --test tests/docker/runtime.test.mjs
```

The test requires a local origin and a project name ending in `-smoke`. Use a fixed host port for this suite; Docker assigns a new random port when a container published on port `0` is recreated. The runtime test enables the PostgreSQL profile in the single Compose file. It checks container privileges, setup/auth, host metric simulation, queries, firing/recovery, SSE, persistence after app recreation, readiness during database outage, backup/restore, credential decryption, and browser sign-in. It sends no real external email messages. Remove only the dedicated QA stack/volumes:

```sh
docker compose --env-file /tmp/observed-smoke.env down --volumes
```

## Choosing checks

Simple copy/style changes need lint, documentation checks, and relevant visual inspection. Contract changes need typecheck/unit tests. Permissions/persistence need integration and direct requests. Stream/layout lifecycle changes need the relevant browser checks. External email tests require explicitly authorized test recipients. Avoid tests that merely mirror implementation without checking meaningful behavior.

Time zone regression coverage includes unset/blank UTC defaults, invalid IANA identifiers, date rollover, fractional offsets, daylight saving gaps and repeated times, frontend formatting, and firing/recovery email dates. A browser fixture runs with an America/Los_Angeles device zone and Asia/Jakarta application zone to verify absolute query boundaries and reopening the range picker against the built application. No real notifications are sent by these tests.

## Container database modes

```sh
bun run test:docker
```

Requires Docker and Compose. The test builds the current image and creates uniquely named test projects, random credentials, and disposable databases for container PostgreSQL, an application-only stack using external PostgreSQL, and `docker run` with both `--env-file` and `-e`. It checks health, migration readiness, configured time zones, and the non-superuser application role, then removes its own containers, volumes, and test image. No existing database or real notification destinations are used. Set `DOCKER_TEST_IMAGE` to reuse an already built image; the test does not delete a supplied image. Compose configuration checks also verify that the external deployment requires no PostgreSQL administrator password or local build context.

## Docker Hub distribution bundle

The unit suite builds and extracts a client archive, verifies that its image is pinned, rejects invalid image names and archive replacement, and checks that source/build files and local secrets are absent. Container-mode tests run the bundled Compose file and inline database initialization, so published-image installation is verified without a source checkout. `bun run release:docker NAMESPACE/observed:VERSION OUTPUT.tar.gz` only creates a local archive; it never logs in or pushes an image.

Docker Hub publication itself requires configured GitHub Actions variables/secrets and a release tag. Local Docker testing verifies the host architecture; the publish workflow builds AMD64 and ARM64 images on separate native GitHub runners through Buildx. Per-architecture version tags are combined into the release manifest only after both jobs succeed; stable latest is promoted afterward. Do not report registry publication or remote CI success without observing a completed run.

## Release output checks

`bun run build` minifies the application, prepares the output, and rejects source map artifacts or directives. `bun run verify:output` performs the verification again without changing files. Unit tests cover external/inline/compressed maps, dependency debug-comment cleanup, preserved executable code/license notices, and repeated preparation. Container tests inspect the final runtime image. Run `bun run test:production` after changing build/minification settings to exercise the actual output through browser, permission, query/editor, and firing/recovery notification flows against isolated databases and simulated services.

Docker publish metadata tests execute the workflow validation script with stable and prerelease tags, verify separate GitHub job outputs, and reject malformed tags before publication.

## Failure-path regressions

Unit tests simulate failed transaction rollback and advisory unlock without opening a real database connection, checking that broken connections are destroyed and original application errors survive. Query-runner tests cover partial failure, stable aliases, request cancellation, and stale result suppression. Upstream tests cover malformed responses and interrupted bodies; notification tests cover JSON fallback when a readable stream is unavailable. Browser coverage verifies that a surviving query keeps its own legend on desktop and mobile. Dashboard tests reject duplicate identities and verify restore behavior for panels sharing a title.

Formatting checks run the same Prettier/ESLint pipeline without modifying source files. Release checks also verify that the standard MIT LICENSE with AMTI copyright is included in the client archive and application image, with MIT image metadata and no separate NOTICE file. The image-export bundle retains its dependency license comment.

## Built-in documentation

Documentation tests check catalog paths, relative links and examples, URL safety, Markdown sanitization, public access without application API requests, search, code/tables/diagrams, separate documentation layout and unchanged application sidebar/bottom navigation, and desktop/mobile bounds. The build imports Markdown and JSON from `docs` into the documentation route; container builds must include these sources even though the final image needs only compiled output.

Documentation screenshot coverage checks bundled local assets on desktop/mobile; capture instructions and privacy rules are in [Maintaining documentation](documentation.md).

For development-mode coverage, point `BROWSER_BASE_URL` at an isolated Nuxt development server and run `node --test tests/browser/documentation.test.mjs`. Check a cold dependency cache and an architecture-page reload as well as production output. The ELK CommonJS dependency used by Mermaid must remain in Vite's explicit dependency optimization list; a successful production build does not prove development-module interop.


Security regressions cover reserved field names in imported/editor options, browser anti-framing and MIME headers, and HTTP 415 responses for non-JSON form bodies. `audit:dependencies` checks all locked dependencies against the current advisory database and runs in CI and release verification. The published runtime uses Alpine with distribution updates; image publication refreshes the runtime build stage rather than reusing its package-update cache. Release verification scans its local verification image with a commit-pinned Trivy action and blocks publication on reported advisories, including unfixed ones. Re-run image vulnerability scans for each release. See the [security review](security-review.md) for the retained origin/proxy policies and verification limits.


MFA regression coverage verifies standard TOTP vectors, pending enrollment, encrypted secrets, optional defaults, password-only challenges without sessions, expiry/rate limits, replay prevention, single-use and replaced recovery codes, concurrent completion, password-reset invalidation, other-session revocation, and provider-session behavior. Live browser coverage exercises Profile setup and code downloads, authenticator/recovery sign-in, the Users MFA column, regeneration/disable, and mobile bounds against an isolated database. Tests use synthetic secrets and never enroll a real account.

Mobile list regression coverage exercises all five paginated collections, empty search results, page resets, bottom navigation, appearance controls, desktop table restoration, and scroll-triggered notification history. PostgreSQL notification integration coverage checks complete descending history traversal without duplicates and permission-filtered pages.

Authentication coverage verifies session-cookie versus persistent-cookie behavior, preference retention through refresh and MFA, and six-digit PinInput entry/paste in sign-in and Profile dialogs.

Sidebar coverage checks its fresh-browser collapsed default, both saved states after reload, and persistence independent of cookies, alongside desktop/mobile active navigation.

The MFA browser flow also verifies a reminder after each password sign-in when MFA is disabled, its persistence beyond the normal toast timeout, the absence of a close icon, both Remind me later and Activate MFA actions, and suppression on reload and token refresh.

Profile password checks cover independent visibility toggles, mismatch validation without an HTTP save, matching confirmation, session revocation and signing in with the new password.

Snapshot browser coverage downloads dashboard/panel PNG and SVG files with synthetic readings, verifies image signatures and SVG text/structure, opens downloaded images independently, checks reader access, confirms no new metric queries, and exercises mobile/dark appearance. Snapshot cloning freezes DOM text and computed appearance before asynchronous image/font embedding. Tests never capture real accounts or send external notifications.


File logging regressions use temporary directories and isolated databases: default-off behavior without filesystem writes, append/restart behavior, time-zone midnight rotation, severity filtering, retention boundaries, nested secret redaction, safe error diagnostics, symlink protection, bounded failure handling, ordered flushing, HTTP request IDs/statuses, and lifecycle records. Never point log tests at an installation's real log directory.

Run `bun run test:production --logging-only` for the built application's isolated logging checks, including default-off behavior and a verified graceful-shutdown record. The normal `test:production` run includes them as well. The harness generates `LOGGING_TEST_DIRECTORY` and `LOGGING_TEST_ENABLED` for these tests; do not set them to active deployment paths. Container tests also verify the read-only root filesystem, writable persistent log volume, shutdown record, and no further file writes after disabling logging.

Data-availability regressions cover zero/null readings, unsorted samples, missing/future timestamps, truncated results, moving no-data windows, preview validation without delivery, and deduplicated firing/recovery through the existing application service. Browser checks preserve the original panel headers and test the no-data alert editor on desktop/mobile. Live delivery uses synthetic sources and local SMTP capture only; do not test outages or email against an active source.


## OpenAPI and Swagger UI

`bun run openapi:generate` produces root `swagger.yml` from runtime input schemas and the maintained operation/response catalog. `bun run openapi:check` verifies handler coverage, public-route policy, local references, request examples and artifact drift, then runs Redocly OpenAPI validation. `docs:check` includes these checks. There are no remote specification refs or live API calls in validation.

The Swagger browser test opens public `/swagger` at desktop/mobile sizes, checks local spec/assets and the absence of session/data-source requests, counts the documented operations, exercises a read-only health request, and verifies that Bearer authorization is not persisted after reload. It also checks the downloadable YAML response and its declared security/SSE contracts. All interactions use an isolated server and synthetic responses; no real resource writes, user setup or email delivery occur.

## Large query regressions

Query capacity tests cover configurable row/byte/time budgets, complete results beyond 5,000 rows, exact-limit versus truncated results in Flux/InfluxQL, peak-preserving render sampling, and raw metric reducers at 250,000 samples. The browser suite renders 50,000 original rows on desktop/mobile, checks bounded SVG geometry, and scrolls a virtualized table to its final row. Docker checks verify custom capacity environment values in the Compose configuration and start the resulting application.
