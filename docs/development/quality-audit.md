# Code quality and production audit

This review covers the application source, HTTP contracts, dependency composition, database adapters, and built desktop/mobile flows. It records concrete changes and reproducible checks rather than claiming that a rewrite or a successful test run proves every possible deployment correct.

## Architecture and terminology

Internal application infrastructure now consistently uses `Application` naming. Bootstrap composition, error types, the HTTP client and handler, the database schema module, the application layout, and shared layout components follow the same terminology. No compatibility aliases or parallel legacy implementations remain. Public `/api/observe` URLs, `OBSERVE_*` configuration, database identifiers, persisted resources, and the approved visual system remain compatible.

`HttpPermissionPolicy` translates routes and HTTP methods into capabilities. It depends on the `ResourceAuthorizer` port implemented by `PermissionService`, keeping transport decisions outside the resource permission service. Bootstrap injects both dependencies. Administrators retain full access; existing resources still require grants for other roles, and notifications continue to follow alert access.

The architecture checker treats declaration files as types rather than executable modules, recognizes Nitro server routes, and checks their adapter boundaries. Its inventory is generated from the source tree; it is not a manual list of files to keep in sync.

## Authentication correction

A rejected MFA management proof previously looked like an expired access session to the browser HTTP client. The client could renew, repeat the rejected request, and then sign out a user whose session was valid.

The authorization middleware now attaches a Bearer `WWW-Authenticate` challenge when the access session is missing or invalid. A failed MFA proof remains a 401 response without that session challenge. The HTTP client renews only for the explicit session challenge. Unit and browser regressions cover the rejected proof, request count, refresh behavior, and preservation of the active session.

## API documentation

The standalone `/swagger` page loads the bundled `/swagger.yml` contract. It documents all 64 application API operations and 67 schemas, including authentication, MFA, permissions, queries, dashboard imports and revisions, alerts, email accounts, notifications, and health checks. See the [API reference](../reference/api.md).

Request schemas derive from the actual validation contracts. A drift check compares the committed specification with the generator, checks handler coverage and public access policy, validates examples, and rejects unresolved references. Swagger uses local assets, disables remote validation and URL configuration overrides, and keeps entered authorization only in memory. Opening the page does not initialize the signed-in application or execute API operations.

## Dependencies and distribution

The review updated vulnerable transitive versions of node-forge, tar, and terser. Dependency overrides and the lockfile record the selected patched versions. Dependency audit results are a point-in-time check against published advisories, not a guarantee against undisclosed vulnerabilities.

The production build embeds documentation and the API specification. Runtime images retain the standard MIT product license and bundled third-party attribution, and omit source maps. Docker supports PostgreSQL in Compose or an external database with environment configuration through Compose or `docker run`.

## Verification

Run the commands in [Testing and quality checks](testing.md). The review exercises formatting, lint, TypeScript, unit tests, documentation/specification validation, dependency audit, architecture inventory, production build, PostgreSQL integration, browser fixtures, live authentication/permission/email/inbox flows, and isolated Docker database modes.

The 2026-12-02 run passed 140 unit tests, seven PostgreSQL integration tests, 48 browser fixture tests, six live browser tests, and seven Docker tests. The browser fixtures passed across the main run and a focused rerun after correcting a Swagger test selector. Live checks include the MFA invalid-proof regression, permission enforcement, production forms, captured firing/recovery email, inbox events, and logging in both enabled and disabled modes. Formatting, lint, typecheck, documentation/OpenAPI checks, architecture validation, dependency audit, and the production build also passed. The architecture inventory contains 326 runtime modules, seven stylesheets, and 14 feature domains; the dependency audit reported no known vulnerabilities at that time.

Test data and credentials are synthetic. Integration and live browser checks use disposable databases; email is captured by a local SMTP server and InfluxDB responses come from a controlled simulator. No customer data or external notifications are required.

## Verification limits and retained decisions

- Live Google and Microsoft account consent/callbacks require provider configuration and are not exercised against real providers by the production runner.
- External customer InfluxDB and SMTP availability is outside the isolated test environment.
- The existing permissive Origin and forwarded-header policy is retained at the user's explicit request. Its risks and deployment precautions remain documented in the [security review](security-review.md).
- The build still reports the upstream Nuxt Icon development warning and large lazy vendor chunks. These messages are not hidden or treated as proof of a functional failure.
- Static reachability checks cannot prove every dynamic interaction or eliminate the need for deployment monitoring and future regression tests.
