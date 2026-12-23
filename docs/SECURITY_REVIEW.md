# Security and privacy review

**Bottom line.** The rules are real and tested. The enforcement is not. Every check in this prototype runs in the visitor's browser, so anyone can bypass it by editing `localStorage` or calling the engine from the console. That is acceptable for a public, no-sign-in demo with mock data. It is **not** a security control, and nothing here should be read as production-grade. The [production design](#production-design) section says what would enforce the same rules for real.

What the prototype does prove: the policy engine (`src/domain/policy.ts`, `src/domain/engine.ts`) encodes the rules a server would enforce, and the tests show that those rules behave correctly, including under failure.

Test references: **U** = unit test (`src/domain/*.test.ts`), **B** = browser test (`e2e/*.spec.ts`), **—** = not tested, **N/A** = not applicable to a client-only prototype.

## Identity and privacy

| Scenario | Current behaviour | Risk | Expected in production | Test coverage |
| --- | --- | --- | --- | --- |
| Change persona through browser storage | Possible. The persona selector *is* the identity, by design ("personas stand in for sign-in"). Editing `localStorage` also works | Anyone can act as anyone | Identity from the IdP (OIDC/SAML) session; the server derives the actor and never trusts the client | N/A |
| Impersonate a security administrator | Possible: pick Aditi in the selector | Full security powers in the demo | Security role from IdP groups, checked on every API call | N/A |
| Role checks: backend or frontend? | Frontend only. The engine throws `PolicyError` for disallowed actions, and the UI hides controls | A console call can bypass the UI, but not the engine; editing storage bypasses both | The same checks run server-side; the UI only mirrors them | U (engine refusals), B (restricted persona sees no controls) |
| See another employee's sensitive requests | Lists are scoped (`visibleRequests`, `visibleKeys`); justifications are shown only to people with a reason to see them (`canSeeJustification`). All data is still in the browser | Scoping is cosmetic against a determined user | Server returns only rows the caller may see (resource-level authorisation) | U, B (scoped visibility) |
| View a secret or credential | Impossible: no secret value exists anywhere. Keys show the last 4 characters only. Free text that looks like a credential is refused | None in the demo | Secrets live only in the tool or a vault; the governance service stores a reference and fingerprint, never the value | U (secret pattern), B (secret never rendered) |
| Sensitive fields in browser logs | No `console.log` of state. `console.error` only on unexpected errors. Purpose text sits in `localStorage` in plain text | Low (mock data) | No client storage of request contents; structured server logs with redaction | B (no console errors on any route) |
| Unauthorised administrative actions | Refused by the engine: e.g. a manager can't narrow access, a non-admin can't keep a dormant key, an owner who is the only admin can't keep their own dormant key | Bypassable by editing storage (above) | Server-side authorisation per action and per resource | U, B |
| Prototype clearly not production auth | Banner on every page ("Demo mode … no real API keys"), README and this document | Reviewer confusion | — | Manual (banner on every page) |

## Approval integrity

| Scenario | Current behaviour | Risk | Expected in production | Test coverage |
| --- | --- | --- | --- | --- |
| Approve own request | Refused. Routing skips the requester; with no independent approver it goes to security | — | Same, server-side | U (all tools × people), B |
| Requester as backup approver | Refused. Escalation picks a backup that is neither the requester nor someone already deciding; with none, the request goes to security's stuck list | — | Same | U (routing), B (escalation) |
| One person, two conflicting decisions | Refused. A person holds at most one step per request; a decided step can't be decided again ("No decision is waiting for you") | — | Same, plus a unique constraint per (request, step) | U |
| Replayed approval | Refused for the same reason: the step is no longer pending | — | Idempotency key per decision; replays return the original outcome | U |
| Two approvers at the same time | Engine actions are synchronous in one tab. Across tabs, each save carries a revision; a tab with an out-of-date copy has its action refused ("Another tab changed the demo data first") and reloads | Without this, a stale tab could silently overwrite a decision (fixed 23 Dec) | Optimistic concurrency (row version) in the database; `409 Conflict` to the loser | B (two tabs) |
| Request changes after approval | No edit path exists for a submitted request. Only the tool admin or security can change the grant (approve with less access), and that change is audited with the original kept | — | Same; any change resets later approvals | U |
| Risk recalculated on the actual grant | Yes. The grant is re-classified on the reduced bundle, then that level's end-date limit applies. The original request and its risk stay on record | — | Same | U, B (narrow to Standard; narrow while still High) |
| Bundle bypasses High classification | No. Bundle labels are display text only; the High rule (admin, sensitive data, org-wide, no end date) is central and frozen | — | Policy stored centrally and versioned; bundle admins can't edit it | U, B (relabel keeps risk) |
| High grant without an end date | Refused at approval and again at issuance | — | Same | U, B |

## Network and infrastructure failures

| Scenario | Current behaviour | Risk | Expected in production | Test coverage |
| --- | --- | --- | --- | --- |
| Network disconnects | Simulated. Nothing is saved, the form keeps its answers, retry works | — | Same; client retries with the same idempotency key | B |
| Request times out / response lost | Simulated "lost confirmation". Retry returns the same request (client ID), never a duplicate | — | Server-side idempotency keys with a retention window | U, B |
| Duplicate submissions create duplicate keys | No: one client ID, one request | — | Same | U, B |
| Notification fails | The action is saved; the message shows as failed with a retry; audited as `notification_failed` | A dormant owner who is never told still loses nothing: the 14-day timer escalates to the tool admin anyway | Outbox pattern, retries with backoff, dead-letter queue, alert on repeated failure | B (request notifications; dormant release) |
| Approval service unavailable | Decisions are refused and nothing changes. For emergencies, restricted break-glass opens | — | Same; break-glass on a separate path | B |
| Issuance succeeds but the response is lost | Simulated as "integration unavailable": approved but not issued, with a retry. The state never says Issued until issuance is confirmed | A real tool could issue twice without idempotency | Issue with an idempotency key; reconcile against the tool's key list | B (integration down then retry) |
| Revocation fails | Shown as **Revocation failed: treat this key as live**, with a retry | — | Same; page the owner and security | U, B |
| UI shows a false successful revocation | No. "Sent" and "Revoked and verified" are separate states; only verification counts | — | Verification reads the tool's state | U, B |
| Operations idempotent / retries safe | Submit (client ID) and retries of issuance, notification and revocation are safe. Decisions are guarded by step state | — | Server idempotency keys for every mutating call | U, B |
| Escalation path | 4 working hours → backup approver; 1 working day → security's stuck list; break-glass after 15 minutes for incidents | — | Same, run by a durable scheduler | U, B |

## Lifecycle failures

| Scenario | Current behaviour | Risk | Expected in production | Test coverage |
| --- | --- | --- | --- | --- |
| Owner leaves | Backup becomes owner. With no backup: "ownership unresolved", the manager holds it, the key stays on. A dormant check moves to the new owner, or to the tool admin and manager | — | Leaver signal from HR or the IdP | U, B |
| Backup unavailable | No availability signal is modelled. Escalation timers still move decisions on | Stalls until the timer fires | Out-of-office from the IdP or calendar; skip to the next approver | — |
| Dormant key with critical dependencies | Never switched off automatically. Revocation needs a dependency assessment and acknowledgement | — | Same | U, B |
| Renewal pending at expiry | 5-day grace with reminders; then critical keys become Renewal overdue (still on) and the decision is escalated. A critical key with no renewal request shows Renewal overdue at its end date and is escalated after the same 5 days (escalation added 23 Dec) | — | Same | U, B |
| Renewal rejected | The key returns to Active with its existing end date (not extended); then grace and expiry rules apply. Before 23 Dec it stayed stuck in "Renewal pending" (fixed) | — | Same | U |
| Grace period ends | Non-critical: "Expired, not revoked" until a verified revocation. Critical: Renewal overdue, still on | — | Same | U, B |
| Revocation initiated but not verified | "Revocation sent" until verified; never shown as off | — | Same | U, B |
| Tool admin unavailable | Escalation to the second admin, then security | — | Same | U, B |
| Emergency revocation | Security or the incident commander revokes despite dependencies, with rationale; verified; independent review | — | Same | U, B |

## Audit integrity

| Scenario | Current behaviour | Risk | Expected in production | Test coverage |
| --- | --- | --- | --- | --- |
| Events stored server-side | No. Stored in the browser only | Editable by the visitor | Append-only server store (e.g. write-once table or object lock), with hash chaining | N/A |
| Events modified or deleted | Not through the app: entries are frozen objects and no edit path exists. Editing storage can change them | Not tamper-evident | Hash-chained, write-once storage; deletion only by retention policy | U (entries frozen) |
| Actor and timestamp captured | Yes, every entry has `actorId`, `at` (simulated clock), `type`, `ref` and a sequence number | Clock is simulated | Server time; actor from the authenticated session | U |
| Correlation IDs | Partly: every entry references the request, key or incident ID, and submissions carry a client ID. No cross-service trace ID | Harder to trace across services | Trace ID propagated through every service and integration call | — |
| Attempted vs completed actions | Only completed actions and system failures (notification, issuance, revocation) are audited. Refused attempts show to the user but are **not** audited | A denied self-approval leaves no trace | Audit refused attempts as security events | — |
| Independent review of emergency decisions | Mandatory: a reviewer independent of the requester and approver, for break-glass and emergency revocation | — | Same | U, B |

## Production design

The same rules would run behind a real authorisation boundary:

1. **Identity:** SSO through the company IdP (OIDC or SAML); roles from IdP groups (security, IT, tool admins per tool); manager chain from HR.
2. **API service** owning requests, keys and decisions. Every call is authenticated; authorisation is checked per action and per resource. The client is untrusted.
3. **Policy engine:** the current `policy.ts` rules as a versioned server module (or a policy service), evaluated on every submit, decision and grant.
4. **Database** with row versions (optimistic concurrency) and idempotency keys for every mutating call.
5. **Scheduler** for escalations, dormant checks, renewal grace and break-glass timers, using a business calendar with holidays.
6. **Integration workers** per tool (issue, revoke, verify, list keys) behind an outbox, with retries, backoff and a dead-letter queue; failures alert the owner and security.
7. **Notifications:** Slack app with signed requests (interactive buttons call the same API), email fallback.
8. **Audit store:** append-only, hash-chained, server timestamps, retention policy; exported to the SIEM.
9. **Secrets:** never stored; the tool or a vault holds them. The service keeps references and fingerprints.

See [ARCHITECTURE.md](ARCHITECTURE.md) for how the prototype is built today.

## Hardening still open in the prototype

- No Content-Security-Policy header. The other security headers are set in `vercel.json`.
- Refused attempts are not audited.
- There is no availability model for approvers.
