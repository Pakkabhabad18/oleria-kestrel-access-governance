# Architecture

```
src/
  domain/          framework-free business logic (no React)
    types.ts       plain JSON-serialisable types
    policy.ts      central rules: classification, end dates, routing, validation, duplicates (pure, frozen)
    engine.ts      state machines for requests and keys, simulated integrations, audit log
    seed.ts        people, tools, bundles, incidents, demo adjustments
    tableA.ts      the 35-key mock inventory from the workbook
    scenarios.ts   the four guided journeys and hard cases
    *.test.ts      Vitest unit tests
  state/store.ts   bridges the engine to React (useSyncExternalStore) and saves to localStorage
  components/
    ui/            Button, Card, Badge, Field, Dialog/Sheet, Tabs, Toast (Radix + Tailwind)
    app/           Shell (sidebar, top bar, demo banner, scenario guide), simulation panel, domain badges, audit list
  pages/           one file per screen
e2e/               Playwright tests
```

## Key design choices

**Rules are separate from state, and state is separate from UI.** `policy.ts` only computes; it never mutates. Risk is derived from a grant's access attributes and end date. A bundle's catalog label is passed in but never read by a rule, which is how "bundle admins can't override central risk" is enforced in code, not just in copy.

**Explicit state machines.** `REQUEST_TRANSITIONS` and `KEY_TRANSITIONS` list every allowed move. Any other move throws, so an impossible state (for example `revoked_verified → active`, `dormant_owner_check → revocation_pending` without the tool admin, or `revocation_sent → revoked_verified` without a verification step) can't happen silently.

**Two error types.** `PolicyError` means the rules refused the action (for example self-approval). `NetworkError` means a simulated system failed; the engine guarantees nothing was half-saved. The UI's `useRunner` shows a success toast only when the action returned normally, and never on either error.

**Idempotent submission.** Every request form carries a client ID. Re-submitting the same ID (after a lost confirmation or a double click) returns the existing request and logs `duplicate_submission_ignored`.

**Audit log.** Each audit entry is `Object.freeze`d when written and the app only ever appends to the log. It is stored in the browser, so anyone can edit it through developer tools: it is not tamper-proof (see SECURITY_REVIEW.md). System actions are attributed to "Kestrel Access (automatic)", never to a person.

**Original vs granted.** A request stores `original` + `originalRisk` and `grant` + `risk` separately. Narrowing changes only the grant, re-classifies it, and adds or drops the security step accordingly.

**Simulated time.** The engine owns a clock. Advancing it evaluates escalations (counted in working hours, Mon–Fri 09:00–17:00 IST, by `workingHoursBetween` in `policy.ts`), the 15-minute break-glass timeout (elapsed minutes), the 24-hour emergency expiry, end dates and the 5-day renewal grace, and the 14-day dormant owner deadline.

**Persistence.** The whole state is plain JSON, saved to `localStorage` under a versioned key. A refresh or deep link resumes where the visitor was; a version change or corrupt data falls back to the seed.

## Hosting

Static build (`dist/`) served by Vercel with an SPA rewrite (`vercel.json`). There is no server, database or secret; nothing about the deployment depends on Claude or any AI service.

## Production architecture (proposed, not built)

Everything above is the **prototype**: a static single-page app in which the policy engine, the data and the audit trail all live in the browser. A real deployment keeps the same policy module and puts it behind a server boundary.

```
 Employee / approver ── SSO (OIDC/SAML via the company IdP) ──▶ Web app      Slack app (signed requests)
                                                                    │                 │
                                                                    ▼                 ▼
                                                        API service (authN on every call, authZ per action and resource)
                                                          │            │              │              │
                                              Policy engine   Request + approval   Key registry   Audit writer
                                              (policy.ts,     service (row        (owner, backup, (append-only,
                                               versioned)     versions, idempo-   end date, deps) hash-chained)
                                                              tency keys)
                                                          │
                                       Outbox ──▶ Queue ──▶ Integration workers (issue / list / revoke / verify per tool)
                                                          │        └─▶ retries with backoff ─▶ dead-letter queue ─▶ alert
                                       Scheduler (business calendar): escalations, dormant checks, renewal reminders and grace, break-glass timer
                                       Notification service: Slack, email fallback, delivery status
```

| Concern | Design |
| --- | --- |
| Identity | IdP groups give roles: security, IT, tool admins per tool. The manager chain comes from HR. The client is never trusted for identity |
| Authorisation | Role-based for actions (who may approve, narrow, revoke) plus resource-level checks (which keys and requests a person may see). Enforced in the API; the UI only mirrors it |
| Data flow | Submit → policy classifies → routing creates steps → decisions (web or Slack call the same endpoint) → issuance through the outbox → key record → scheduler drives the lifecycle → revocation is sent, then verified |
| Failure handling | Idempotency keys on every mutating call. Optimistic concurrency (`409` to the loser of a race). Outbox so a decision and its integration call can't diverge. Retries with backoff, then dead-letter and alert. The state never says Issued or Revoked until the tool confirms it |
| Security boundaries | No secrets stored: the tool or a vault holds them, and the registry keeps a reference and fingerprint. Workers hold per-tool credentials with least privilege. The audit store is writable only by the audit writer |
| Audit and retention | Append-only, hash-chained events with server time, actor, trace ID, and both attempted and completed actions. Retention follows the company's compliance policy (assumed 7 years for access decisions); exported to the SIEM |
| Scalability | Modest volume (about 40 requests a month, 600 to a few thousand keys). One service and one relational database are enough. The expensive part is per-tool integration workers and the monthly inventory sweep, which run asynchronously and per tool |
| Monitoring | Alerts on dead-lettered integration jobs, failed revocations, failed notifications, stuck requests past one working day, and sweep failures |

The threat analysis behind this design is in [SECURITY_REVIEW.md](SECURITY_REVIEW.md).
