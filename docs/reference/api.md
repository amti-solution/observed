# HTTP API

The application API base path is `/api/observe`. Validated request bodies require `Content-Type: application/json` (an optional charset parameter is accepted) and UUID identifiers. There is no generated OpenAPI/Swagger specification; the catalog below maps every current handler. `:id` and `:provider` are path parameters, not literal URL segments.

## Authentication and cross-origin requests

Browsers use HttpOnly cookies. Scripts may send `Authorization: Bearer <accessToken>` obtained from sign-in/setup. A completed sign-in/refresh returns `{user, accessToken, expiresIn: 600}`; MFA-enabled password sign-in instead returns `{mfaRequired: true, challengeToken, expiresIn: 300}` until verification succeeds; refresh tokens are sent only through cookies, not response JSON.

Requests are accepted from any origin, with or without Origin/Sec-Fetch-Site headers. API CORS responses reflect the requesting origin and allow credentials. OPTIONS preflights with Origin and Access-Control-Request-Method return 204 without authentication. Actual requests still require the documented authentication and permissions. Browser cookie delivery follows the existing SameSite Lax policy; cross-site clients can use an access Bearer token.

Example sign-in with a test account and a private, uncommitted payload file:

```sh
curl --request POST http://localhost:3000/api/observe/auth/sign-in \
  --header 'Content-Type: application/json' \
  --data-binary @/absolute/private/sign-in.json
```

The file contains `{"email":"engineer@example.test","password":"YOUR_PASSWORD"}`. Responses and cookie headers contain session credentials: do not copy them into logs/issues. For non-browser refresh, retain response cookies in a private cookie jar and send them to `/auth/refresh`; an access Bearer token does not replace the refresh cookie.

To run a query, privately set shell variable `OBSERVED_ACCESS_TOKEN` to an active access token:

```sh
curl --request POST http://localhost:3000/api/observe/queries \
  --header "Authorization: Bearer $OBSERVED_ACCESS_TOKEN" \
  --header 'Content-Type: application/json' \
  --data-binary @docs/examples/query.json
```

Replace the example source ID in a private copy before requesting. Every endpoint except health/public authentication requires an active session. There is no anonymous dashboard API or permanent API key.

## Contracts and responses

Main schemas: [auth](../../shared/domain/auth.ts), [sources](../../shared/domain/data-source.ts), [dashboards](../../shared/domain/dashboard.ts), [panels](../../shared/domain/panel.ts), [queries](../../shared/domain/query.ts), [alerts](../../shared/domain/alert-rule.ts), [variables](../../shared/domain/variable.ts), [permissions](../../shared/domain/permissions.ts), [notifications](../../shared/domain/notification.ts). Bodies follow their schemas without an additional wrapper unless noted.

Collections generally return arrays; get/create/update returns the record defined by the handler. Do not assume a universal `data` envelope. Notification updates use `{items, unread, cursor, events}`. `auth/session` returns `{user, canRefresh}` for browser bootstrap, whereas `auth/me` requires authentication.

| HTTP status | Typical meaning |
| --- | --- |
| 400 | Invalid JSON body |
| 401 | Invalid or expired session/token |
| 403 | Role or resource permission denied |
| 404 | Resource or provider unavailable |
| 409 | Revision conflict, occupied lock, duplicate name, or referenced resource |
| 413 | Body exceeds 2 MiB |
| 415 | A validated request body is not application/json |
| 422 | Invalid payload, UUID, variable, or time range |
| 429 | Authentication throttling |
| 502 | Remote connection/response failure |
| 503 | Configuration, database, or provider not ready |

Errors follow H3 format with statusCode/statusMessage and sanitized details where available. Do not depend on stack traces. Protected API responses use Cache-Control no-store. There is no universal collection pagination contract; notifications use cursors and versions/history have specific retention limits. Profile session pagination is client-side.

## Endpoint catalog

**Signed-in** means any authenticated role; **Create** means Admin/Editor; **View/Edit** means the resource level capped by role; **Delete** means Admin or a creator with current Edit access. Admin has full access. Reading source metadata needs no resource grant. SMTP connection settings are Admin-only. The options catalog returns only account IDs and names allowed for alert selection.

| Endpoint | Access | Payload / response / side effects | Source |
| --- | --- | --- | --- |
| `GET /api/health` | Public | Database/migration readiness; 200 ok or 503 unavailable | [handler](../../server/api/health.get.ts) |
| `POST /api/observe/alert-rules/:id/evaluate` | Edit alert | Real evaluation; enabled/unmuted rules may notify; no body | [handler](../../server/api/observe/alert-rules/[id]/evaluate.post.ts) |
| `DELETE /api/observe/alert-rules/:id` | Delete alert | Delete under the evaluation lock | [handler](../../server/api/observe/alert-rules/[id].delete.ts) |
| `GET /api/observe/alert-rules/:id` | View alert | One AlertRule | [handler](../../server/api/observe/alert-rules/[id].get.ts) |
| `PUT /api/observe/alert-rules/:id` | Edit alert | alertRuleSchema; update and reset active state when the condition changes | [handler](../../server/api/observe/alert-rules/[id].put.ts) |
| `GET /api/observe/alert-rules` | Signed-in, filtered list | Permitted AlertRule[] | [handler](../../server/api/observe/alert-rules/index.get.ts) |
| `POST /api/observe/alert-rules` | Create alert | alertRuleSchema; create a rule | [handler](../../server/api/observe/alert-rules/index.post.ts) |
| `POST /api/observe/alert-rules/preview` | Create alert | alertPreviewSchema; evaluation with queryResult; no notification delivery | [handler](../../server/api/observe/alert-rules/preview.post.ts) |
| `GET /api/observe/auth/time-zone` | Public | Configured display timeZone; defaults to UTC; no credentials | [handler](../../server/api/observe/auth/time-zone.get.ts) |
| `GET /api/observe/auth/config` | Public | setupRequired and enabled providers | [handler](../../server/api/observe/auth/config.get.ts) |
| `GET /api/observe/auth/mfa` | Signed-in, own account | {enabled, hasPassword, recoveryCodesRemaining}; no secrets | [handler](../../server/api/observe/auth/mfa/index.get.ts) |
| `POST /api/observe/auth/mfa/enroll` | Signed-in, own account | {password}; pending ten-minute QR/key enrollment, not activation | [handler](../../server/api/observe/auth/mfa/enroll.post.ts) |
| `POST /api/observe/auth/mfa/confirm` | Signed-in, own account | {code}; activate pending authenticator, return ten recovery codes once, revoke other sessions | [handler](../../server/api/observe/auth/mfa/confirm.post.ts) |
| `POST /api/observe/auth/mfa/disable` | Signed-in, own account | {password, code}; remove MFA and revoke other sessions/challenges | [handler](../../server/api/observe/auth/mfa/disable.post.ts) |
| `POST /api/observe/auth/mfa/recovery-codes` | Signed-in, own account | {password, code}; replace all recovery codes, return new codes once | [handler](../../server/api/observe/auth/mfa/recovery-codes.post.ts) |
| `POST /api/observe/auth/mfa/verify` | Public, valid password challenge and MFA proof | {challengeToken, code}; consume proof/challenge and issue full session cookies | [handler](../../server/api/observe/auth/mfa/verify.post.ts) |
| `GET /api/observe/auth/me` | Signed-in | Current AuthUser including permissions and pop-up preference | [handler](../../server/api/observe/auth/me.get.ts) |
| `PUT /api/observe/auth/notification-preferences` | Signed-in, own account | {realtimeAlertToasts: boolean}; persist preference and return AuthUser without revoking sessions | [handler](../../server/api/observe/auth/notification-preferences.put.ts) |
| `GET /api/observe/auth/oauth/:provider/callback` | Enabled provider; linking requires a session | OIDC authorization-code callback | [handler](../../server/api/observe/auth/oauth/[provider]/callback.get.ts) |
| `GET /api/observe/auth/oauth/:provider` | Enabled provider; linking requires a session | Redirect to provider; ?link=1 connects an identity to the signed-in account | [handler](../../server/api/observe/auth/oauth/[provider]/index.get.ts) |
| `PUT /api/observe/auth/profile` | Signed-in | profileSchema: update own name/password | [handler](../../server/api/observe/auth/profile.put.ts) |
| `GET /api/observe/auth/providers` | Signed-in | Identity providers linked to the current account | [handler](../../server/api/observe/auth/providers.get.ts) |
| `POST /api/observe/auth/refresh` | Valid refresh cookie | Rotate refresh token and update cookies; no body | [handler](../../server/api/observe/auth/refresh.post.ts) |
| `GET /api/observe/auth/session` | Public | Browser session bootstrap: {user, canRefresh} | [handler](../../server/api/observe/auth/session.get.ts) |
| `DELETE /api/observe/auth/sessions` | Signed-in | {id: UUID}; revoke an owned session | [handler](../../server/api/observe/auth/sessions.delete.ts) |
| `GET /api/observe/auth/sessions` | Signed-in | Own active sessions | [handler](../../server/api/observe/auth/sessions.get.ts) |
| `POST /api/observe/auth/setup` | Public, before setup completion only | setupSchema: name/email/password; create the first Admin | [handler](../../server/api/observe/auth/setup.post.ts) |
| `POST /api/observe/auth/sign-in` | Public | signInSchema: email/password, optional rememberMe (false by default); return an MFA challenge when enabled, otherwise issue session cookies | [handler](../../server/api/observe/auth/sign-in.post.ts) |
| `POST /api/observe/auth/sign-out` | Public | Revoke the available session and clear cookies | [handler](../../server/api/observe/auth/sign-out.post.ts) |
| `DELETE /api/observe/dashboard-folders/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/observe/dashboard-folders/[id].delete.ts) |
| `GET /api/observe/dashboard-folders` | Signed-in, filtered list | Folders relevant to visible resources | [handler](../../server/api/observe/dashboard-folders/index.get.ts) |
| `POST /api/observe/dashboard-folders` | Admin | {name}; create a folder | [handler](../../server/api/observe/dashboard-folders/index.post.ts) |
| `POST /api/observe/dashboard-imports/check` | Create dashboard | dashboardSchema; validate source references; resolve variables and diagnose draft panels before import | [handler](../../server/api/observe/dashboard-imports/check.post.ts) |
| `POST /api/observe/dashboard-imports/preview` | Create dashboard | {document: JSON, dataSourceId: UUID or null}; validate/convert/map local panel and variable sources without queries or saving | [handler](../../server/api/observe/dashboard-imports/preview.post.ts) |
| `POST /api/observe/dashboards/:id/diagnostics` | View dashboard | Diagnose saved queries/variables; no body | [handler](../../server/api/observe/dashboards/[id]/diagnostics.post.ts) |
| `POST /api/observe/dashboards/:id/restore-import` | Edit dashboard | {dataSourceId: UUID or null, restorePanelOptions?: boolean}; repair an imported dashboard | [handler](../../server/api/observe/dashboards/[id]/restore-import.post.ts) |
| `GET /api/observe/dashboards/:id/versions` | View dashboard | Previous version snapshots | [handler](../../server/api/observe/dashboards/[id]/versions.get.ts) |
| `DELETE /api/observe/dashboards/:id` | Delete dashboard | Delete dashboard and associated relations | [handler](../../server/api/observe/dashboards/[id].delete.ts) |
| `GET /api/observe/dashboards/:id` | View dashboard | One Dashboard | [handler](../../server/api/observe/dashboards/[id].get.ts) |
| `PUT /api/observe/dashboards/:id` | Edit dashboard | dashboardSchema with current revision; update and save previous version | [handler](../../server/api/observe/dashboards/[id].put.ts) |
| `GET /api/observe/dashboards` | Signed-in, filtered list | Permitted Dashboard[] | [handler](../../server/api/observe/dashboards/index.get.ts) |
| `POST /api/observe/dashboards` | Create dashboard | dashboardSchema; atomically create dashboard and creator grant | [handler](../../server/api/observe/dashboards/index.post.ts) |
| `POST /api/observe/data-sources/:id/test` | Admin | Run a connection query using the saved source | [handler](../../server/api/observe/data-sources/[id]/test.post.ts) |
| `DELETE /api/observe/data-sources/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/observe/data-sources/[id].delete.ts) |
| `PUT /api/observe/data-sources/:id` | Admin | dataSourceSchema; omitted secret preserves it, empty string removes it | [handler](../../server/api/observe/data-sources/[id].put.ts) |
| `GET /api/observe/data-sources` | Signed-in | DataSource[] metadata without secrets | [handler](../../server/api/observe/data-sources/index.get.ts) |
| `POST /api/observe/data-sources` | Admin | dataSourceSchema; save a source | [handler](../../server/api/observe/data-sources/index.post.ts) |
| `GET /api/observe/notifications` | Signed-in, follows alert access | Snapshot/update with optional ?after=cursor | [handler](../../server/api/observe/notifications/index.get.ts) |
| `POST /api/observe/notifications/read` | Signed-in, follows alert access | {id: UUID} or {through: cursor}; mark own notifications read | [handler](../../server/api/observe/notifications/read.post.ts) |
| `GET /api/observe/notifications/stream` | Signed-in, follows alert access | SSE notifications events; optional ?after=cursor | [handler](../../server/api/observe/notifications/stream.get.ts) |
| `POST /api/observe/queries` | Signed-in, all sources | querySchema; QueryResponse with at most 5,000 rows | [handler](../../server/api/observe/queries/index.post.ts) |
| `POST /api/observe/smtp-accounts/:id/test` | Admin | Verify SMTP connectivity/authentication without sending mail | [handler](../../server/api/observe/smtp-accounts/[id]/test.post.ts) |
| `DELETE /api/observe/smtp-accounts/:id` | Admin | Delete only when no longer referenced | [handler](../../server/api/observe/smtp-accounts/[id].delete.ts) |
| `PUT /api/observe/smtp-accounts/:id` | Admin | smtpAccountSchema; omitted password preserves the saved password | [handler](../../server/api/observe/smtp-accounts/[id].put.ts) |
| `GET /api/observe/smtp-accounts/options` | Signed-in, filtered by alert access/creation | Sender account IDs and names only | [handler](../../server/api/observe/smtp-accounts/options.get.ts) |
| `GET /api/observe/smtp-accounts` | Admin | Accounts with hasPassword; no saved password/ciphertext | [handler](../../server/api/observe/smtp-accounts/index.get.ts) |
| `POST /api/observe/smtp-accounts` | Admin | smtpAccountSchema; password required when username is set | [handler](../../server/api/observe/smtp-accounts/index.post.ts) |
| `GET /api/observe/users/:id/permissions` | Admin | Read UserPermissions | [handler](../../server/api/observe/users/[id]/permissions.get.ts) |
| `PUT /api/observe/users/:id/permissions` | Admin | UserPermissions; replace grants and revoke target sessions | [handler](../../server/api/observe/users/[id]/permissions.put.ts) |
| `DELETE /api/observe/users/:id` | Admin | Delete a user; self/last-Admin protections apply | [handler](../../server/api/observe/users/[id].delete.ts) |
| `PUT /api/observe/users/:id` | Admin | userInputSchema; update a user | [handler](../../server/api/observe/users/[id].put.ts) |
| `GET /api/observe/users` | Admin | List users | [handler](../../server/api/observe/users/index.get.ts) |
| `POST /api/observe/users` | Admin | userInputSchema; create a local user with a password | [handler](../../server/api/observe/users/index.post.ts) |
| `POST /api/observe/variables/resolve` | Signed-in, all sources | variableResolutionSchema; selections/variables/values/errors | [handler](../../server/api/observe/variables/resolve.post.ts) |

## SSE and replay

`GET /api/observe/notifications/stream?after=<cursor>` sends frames named `notifications` containing NotificationUpdate. Clients retain the string cursor and supply it when reconnecting. Without a cursor, history becomes the initial snapshot rather than a reason to replay historical toasts. The server checks access on each read and emits periodic heartbeats; JSON fallback uses GET notifications.

## Adding an endpoint

Update role/resource policy, controller, client, schema, tests, and this catalog together. `bun run docs:check` compares METHOD/path signatures against handler files so endpoints cannot be silently omitted. Check linked handlers/services for exact action-specific responses instead of inferring them from route names.

### Notification history

`GET /api/observe/notifications?history=true` returns `{ items, nextBefore }` with up to 25 visible events, newest first. Pass the returned string cursor as `before` with `history=true` to fetch the next page. `nextBefore: null` marks the end. History requests cannot also pass `after`; invalid cursors return 422. The existing snapshot, polling `after`, and SSE contracts are unchanged.

## Data freshness contracts

Panel options may include `freshness: {enabled, delayedAfter, offlineAfter, timestampField, field}`. Durations are integer seconds, up to 2,592,000; `offlineAfter` must be greater than `delayedAfter`. Omitted settings use enabled/120/300/auto defaults. The configuration is retained in native dashboard JSON import/export and revisions. No extra panel polling endpoint is added; badges derive from the existing query results.

Alert bodies and previews accept `condition: "threshold" | "no_data"` (omitted means threshold), optional `timestampField`, and `noDataFor` (required for no_data, 30–2,592,000 seconds). Existing threshold fields remain in the common request shape but do not decide no-data conditions. The editor supplies them. Availability checks override `from`/`to` with their moving timeout window and require supported time-range macros. `field` selects the numeric reading column in both modes.

No-data evaluations add `condition: "no_data"` and `lastSeen` (ISO instant or null); `value` is data age in seconds or null when no sample is available. Notification payloads preserve these fields and use `threshold` for the timeout in seconds and `operator: "gte"`. Older notifications without a condition keep threshold semantics. PostgreSQL stores these additive fields in the existing configuration/runtime/payload JSON; no new migration or access permission is required.

See the [no-data alert JSON example](../examples/no-data-alert.json) for a complete request. Replace the example source ID with an accessible source.
