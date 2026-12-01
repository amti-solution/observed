# Security review

This review covers the Observed source tree after release 1.0.6 and the security changes for release 1.0.7. Findings and scanner results are a snapshot dated November 28, 2026, not a certification that the application is vulnerability-free. The changes described here must be built and deployed before they protect an existing installation.

## Scope

The review inspected authentication and OIDC, session rotation/revocation, role and resource permissions, notifications, request parsing, JSON import and field configuration, credential encryption, parameterized persistence, upstream requests, SMTP delivery, documentation rendering, dependencies, and the Docker runtime. Automated verification uses disposable PostgreSQL databases and simulated metric/SMTP services. It does not send real email or probe customer infrastructure.

## Remediated findings

| Finding | Change | Regression coverage |
| --- | --- | --- |
| Prototype mutation through imported field override names | Treat imported and queried field names as own properties; never reuse inherited objects for field settings. Apply the same rule in the editor. | Reserved field names remain usable without modifying Object.prototype or Object. |
| Vulnerable transitive build dependencies | Resolve esbuild to 0.28.2 or later and minimatch to 11.0.9 or later through lockfile overrides. | Dependency advisory audit, install, type checks, unit tests, build, and container checks. |
| Browser framing and MIME confusion | Send framing restrictions, nosniff, a restrictive base/object/frame policy, referrer policy, and disabled unused browser permissions. | Direct requests verify page/API response headers. |
| JSON accepted under browser form content types | Require application/json at the shared validated-body boundary, including optional charset parameters. | Plain-text and form requests receive HTTP 415. This is not complete CSRF protection under the retained cross-origin policy. |
| Unnecessary distribution packages in the runtime image | Use the Alpine Bun runtime and apply available distribution updates. Force the runtime stage to refresh during image publication. | Container database modes, application runtime tests, and vulnerability scanning of the built image. |

The dependency findings were [esbuild GHSA-g7r4-m6w7-qqqr](https://github.com/advisories/GHSA-g7r4-m6w7-qqqr) and [minimatch GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249). The esbuild advisory concerns its Windows development server; the minimatch advisory concerns pattern amplification. Their presence did not establish a remote production exploit in Observed, but both dependency versions were replaced.

## Scanner snapshot

- `bun --no-env-file audit --json` returned an empty advisory object after updating the two transitive dependencies. All locked dependencies were included.
- Trivy 0.76.2 scanned the published `amtisolustion/observed:1.0.6` digest `sha256:cca1782c3f69dbfc1c30ba848f590c7a3766a6fddd4bec7a331a996376005d75`. It reported 255 Debian package/advisory matches across 118 distinct identifiers: 56 High, 106 Medium, 78 Low, and 15 Unknown. There were no detected Node-package advisories. Repeated matches can refer to the same identifier in several installed packages; they do not represent 255 independently demonstrated application exploits.
- The locally rebuilt Alpine runtime, after distribution updates, had **zero reported OS or Node-package advisories** with the same scanner database. This result applies to that candidate image and scan date, not to the still-published 1.0.6 image or future releases.
- A limited private-key/GitHub-token/AWS-key signature check of tracked non-test source files found no matches. It did not inspect private environment files or Git history and is not comprehensive secret detection.

## Retained risks

The product owner explicitly retained the existing origin and forwarded-header policies during this review. These are not closed findings:

- **Credentialed cross-origin access:** APIs reflect any Origin and allow credentials. SameSite=Lax does not isolate sibling origins on the same site. A compromised sibling application can potentially read private API responses or perform authenticated actions in a signed-in browser. Requiring JSON reduces form-based attacks but does not prevent credentialed CORS requests. There is no general CSRF-token boundary.
- **Forwarded-header spoofing:** the application trusts forwarded host, scheme, and client IP. Direct access or a proxy that passes client-supplied values can affect OAuth callback construction, Secure-cookie decisions, and IP-based throttling. Deployment infrastructure must overwrite these headers and prevent direct access to the upstream listener. Email-based throttling still applies to local sign-in.
- **Shared data-source privileges:** every signed-in user can query every configured source. Dashboard grants are not raw-data isolation. Use read-only InfluxDB credentials with the smallest required scope. Flux is an upstream execution language, not an application sandbox; its capabilities and network egress need controls on the InfluxDB side.
- **Initial setup exposure:** the first administrator is created through public one-time setup. Complete setup before exposing a new installation to untrusted traffic. Atomic setup prevents a second administrator bootstrap, but does not prove that the first person reaching an unconfigured installation is its owner.

SMTP without TLS and plain HTTP data sources remain explicit administrator options for local networks. Use encrypted transport for untrusted networks. Infrastructure-level request throttling, resource quotas, HTTPS, database access, key storage, and backup security remain deployment responsibilities.

## Local verification results

The following checks passed against the local security changes:

| Check | Result |
| --- | --- |
| Frozen lockfile installation | 965 installs checked; no changes required |
| Formatting, lint, TypeScript, production build | Passed |
| Unit suite | 116 passed, 0 failed |
| PostgreSQL integration | 6 passed, 0 failed, using disposable databases |
| Built-production browser and live API suite | 42 fixture tests and 3 live tests passed |
| Docker database modes | 6 passed, including bundled/external PostgreSQL and docker run |
| Local Alpine runtime smoke | Documentation and runtime checks passed, including auth, query, firing/recovery, SSE, persistence, backup/restore, and readiness recovery |
| Dependency advisory audit | No reported advisories |
| Candidate image vulnerability gate | No reported OS or Node-package advisories across all severities |
| Documentation and architecture inventory | Valid; no unresolved/invalid architecture findings |

Nuxt still emits the existing DevTools addCustomTab deprecation warning during preparation/build. It is not a reported security advisory and was not suppressed. Remote CI, Docker Hub publication, and customer deployment were not performed during the local review; publication is a separate release operation.

## Release safeguards

CI runs the dependency advisory audit and unit regressions. Release verification builds a local runtime image, exercises its Docker database modes, and scans it with a commit-pinned Trivy action before allowing the publication job to run. All reported severities, including unfixed advisories, fail this scan; no advisory ignore list is added. The multi-platform publication job builds from the verified commit. These checks run in GitHub Actions after pushing the changes and publishing a release or dispatching its existing tag.

## Reproducing checks

```sh
bun run audit:dependencies
bun run format:check
bun run lint
bun run typecheck
bun run test
bun run test:production
bun run test:docker
bun run docs:check
bun run audit:architecture --inventory
```

For an image review, use an up-to-date vulnerability database and scan the exact digest intended for deployment:

```sh
docker build --pull --no-cache-filter runtime --tag observed:security-review .
trivy image --scanners vuln observed:security-review
```

The published 1.0.6 image was separately scanned before changing its runtime base. It contained Debian package advisories; replacing source files does not update that published image. A new image must be built and published separately.

Dependency audits cover published advisories, not unknown vulnerabilities. Container package scanners do not prove that bundled runtime binaries or application logic are safe. Source inspection and tests do not replace independent penetration testing. Real Google/Microsoft tenants, external SMTP/InfluxDB servers, production proxy rules, denial-of-service load, all CPU platforms, and Git history secret detection are outside this local verification scope.
