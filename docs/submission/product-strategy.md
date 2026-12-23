# Product strategy (FINAL)

Prakash Bhabad · Oleria Product Intern assignment · 23 Dec 2026. Consistent with [brief v5](brief/kestrel-brief-v5-FINAL.pdf) and the [live prototype](https://oleria-kestrel-access-governance.vercel.app). Working notes that led here are in [`archive/`](archive/).

## Outcome

When a key leaks, Kestrel knows what it reaches and who can turn it off in minutes, not 3 days, and getting a key the sanctioned way is no slower than making one yourself. Approval counts are not the goal.

## The problem, in one line

Not unapproved keys: **keys with no person, no purpose and no end, plus a sanctioned path slower than going around it.** In the 35-key sample, 40% have no owner, 100% have no end date, and 3 of 10 critical keys are unowned.

## Principles

1. **The fast path is the compliant path.** Low-risk keys issue in under 2 minutes, or engineers go back to personal keys.
2. **Ownership before access.** No key without an owner, a backup, a purpose and a finite end date.
3. **People decide what they know.** Manager: is the work real? Tool admin: what access fits? Security: only the High exceptions.
4. **Never switch off blind.** Dependencies are shown before revocation; nothing with a dependency, and nothing dormant, is switched off automatically.
5. **State is honest.** Approved is not issued; expired is not off; only a verified revocation counts. Failures are shown, never reported as success.
6. **Measure failure, not usage.** Bypass rate is the alarm; a busy process can still be bypassed.

## Who it serves

Primary user: engineers and analysts, the only people with a faster way round. Approvers: managers and tool admins. Main beneficiary: security (3 people). IT operates the catalog; the CTO sponsors.

## What we build (MVP) and why in this order

| Item | Impact · effort | Why now |
| --- | --- | --- |
| Required owner, backup, purpose, end date | High · Low | The root cause; four fields |
| Catalog of bundles with instant Low keys | High · Medium | Beats the 2-minute workaround |
| Duplicate check at request time | Medium · Low | R-3 removes a key instead of adding one |
| Risk routing with working-hour escalation | High · Medium | Parallel manager + tool admin; security only for High |
| Emergency path with break-glass fallback | High · Low | Incidents are peak bypass pressure (R-4) |
| Full lifecycle: renewal, grace, dormant owner check, leaver handover, dependency-checked revocation, verification | High · Medium | The "working to turned off" half of the brief |
| Monthly sweep with separate bypass and legacy queues | High · Medium | The only way to measure bypass |

Deferred: legacy campaign beyond waves 1–3, access certification, event-triggered discovery, risk scoring dashboards. Out of scope: technical key creation and revocation.

## Two workstreams

**New-key governance** from launch day. **Legacy remediation** in risk waves (critical unowned → admin unowned → dormant unowned → duplicates), never all 600 at once, and never by automatic disabling.

## What makes this different from a generic access-request tool

- The request is a **registration**: ownership is captured before the key exists, instead of discovered afterwards.
- **Duplicate check first**: a request can end with *fewer* keys (R-3).
- **Approve with less access** re-classifies the grant centrally while the original request and its risk stay on record (R-2).
- **No surprise denials**: unmatched requests go to a person.
- **Dormant keys ask the owner first** and escalate to an explicit admin decision; production dependencies can delay, but never veto, containment of a leaked key.

## Success measures

Ownership (owner %, backup %, time to identify an owner during an incident), time to a working key by route, and bypass rate. Targets are illustrative until two months of post-launch data exist; the "under 10% to security" aim was dropped because the sample says 37–43% of keys are High by access.

## Known limitations

A monthly sweep cannot catch a bypass key between scans. Leaver and usage signals are assumed to exist. The sample is 35 mock keys; scaled figures are estimates.
