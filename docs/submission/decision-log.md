# Decision log (FINAL)

All product decisions, in order. Decisions 1–14 were made while planning (original wording in [`archive/plan-and-decision-log-original.md`](archive/plan-and-decision-log-original.md)); 15–31 were made while writing the brief and building and reviewing the prototype. Where a later decision replaces an earlier one, it says so.

| # | Decision | Reason | Alternative rejected | Trade-off | Date |
| --- | --- | --- | --- | --- | --- |
| 1 | The problem is unowned, unseen keys; approval is a means | The 3-day leak was an ownership failure | "Unapproved keys" as the problem | Must still honour the CTO's request mandate | 21 Dec |
| 2 | Mock data: 35-key workbook with environment, risk, status, criticality columns | Covers every case in the PDF; within 25–40 | 30-key CSV | None material | 21 Dec |
| 3 | Web is the system of record; approvers decide in Slack | Approvers already live in Slack | Web only; Slack only | Prototype shows decisions on the web | 21 Dec |
| 4 | Standard keys: manager confirms the need and tool admin sets access, in parallel | Each answers what they know; parallel avoids stacked waits | Manager alone; sequential | A second person on every Standard request | 22 Dec |
| 5 | Legacy keys don't gate the launch | Cleanup first would delay the fast path | Clean up first | 600 keys stay risky longer | 21 Dec |
| 6 | No finding switches a key off automatically | K-003: blind switch-off stops releases | Disable on discovery | Slower than instant disable | 22 Dec |
| 7 | Launch = paved road + monthly sweep | Bypass must be measured | Everything at once | Legacy handled in waves | 22 Dec |
| 8 | Findings: detect → investigate → remediate, each with a named person | Finding 600 keys told nobody who acts | One security-owned list | Owners get queue items | 22 Dec |
| 9 | Impact vs effort, not RICE | Reach and confidence would be invented | RICE | Less precise-looking | 22 Dec |
| 10 | Two workstreams; legacy in risk waves | Queuing 600 overwhelms the team | Queue everything | Low-risk legacy waits longest | 22 Dec |
| 11 | Full shutdown lifecycle in MVP; technical revocation out of scope | PDF asks "working to turned off" | End date only | Bigger MVP | 22 Dec |
| 12 | Separate duplicate and emergency paths | R-3 and R-4 differ from routine requests | One path with exceptions | More screens | 22 Dec |
| 13 | Preventive and detective controls kept separate; sweep gap stated | A monthly sweep can't stop a leak between scans | Claim the sweep prevents bypass | Event-triggered discovery later | 22 Dec |
| 14 | Targets labelled illustrative | No real Kestrel data | State as findings | None | 22 Dec |
| 15 | Emergency: one tap by the on-call lead; restricted break-glass after 15 min | A second person without a 3 AM wait (replaces "self-issued" from the first flow draft) | Self-issued; normal route | Break-glass needs strict limits | 22 Dec |
| 16 | Break-glass also opens when the approval service is down; same limits (incident ref, emergency bundles only, security paged, 24 h, independent review) | An outage must not block incident response | Wait for the service | Abuse risk, covered by review | 23 Dec |
| 17 | High = any of admin, sensitive data, org-wide scope, no end date; central and fixed | Bundle owners can't relabel risk | Per-tool rules | Some false Highs | 22 Dec |
| 18 | Drop "under 10% to security"; expect ~15–17 High requests a month | Sample shows 37–43% High by access | Keep 10% | Security load is higher than hoped | 23 Dec |
| 19 | Report three risk numbers separately: High by access, High by current policy, projected High volume | They answer different questions and were being conflated | One "High %" | More to explain | 23 Dec |
| 20 | Approved ≠ issued; expired ≠ off; only verified revocation counts | Honest states prevent false comfort | Single "done" state | More states | 23 Dec |
| 21 | Leaked key: security or incident commander revokes despite dependencies, with rationale; independent review | Dependencies must not veto containment | Owner decides | Possible outage, recorded | 23 Dec |
| 22 | No self-approval; one person never holds two decisions; with no independent admin, security decides | Separation of duties | Allow owner-admins | Slower for small tools | 23 Dec |
| 23 | Dormant: owner asked "still needed?" with 14 days; yes needs a justification and is recorded as an attestation; no or no answer → tool admin dependency assessment and explicit keep/revoke; no valid owner → tool admin and responsible manager; never automatic (replaces "suspend after 14 days" from the first flow draft) | Owner knows best; suspension could break hidden dependencies | Auto-suspend; admin-only review | Dormant keys stay on longer | 23 Dec |
| 24 | A High request may be submitted with no end date, but no key is issued without a finite end date; the approver sets it (≤ 30 days when approved as requested); the original request and its High classification are kept | Never a permanent grant; still captures what was asked | Reject no-end requests at the form | Extra step for the tool admin | 23 Dec |
| 25 | Approve with less access: re-classify first, then enforce that level's maximum (High 30, Standard/Low 90) | The limit must follow the actual grant (R-2 narrows to Standard, 90 days) | Keep the original level's limit | A narrowed High stays at 30 days | 23 Dec |
| 26 | Escalation counts working hours, Mon–Fri 09:00–17:00 IST (4 h → backup approver, 1 working day → security list); the emergency timer counts elapsed minutes | Nights and weekends shouldn't escalate routine work; incidents can't wait | Clock hours | No holiday calendar yet | 23 Dec |
| 27 | Renewal: 5-day grace after the end date; then critical/production-dependent keys become "renewal overdue", stay on, and the decision is escalated to security's list with owner, manager and tool admin notified | Never silently disable a critical production key | Switch off at end date | Overdue keys stay live; visible on the list | 23 Dec |
| 28 | Owner leaves: backup takes over; with none, manager holds it, key stays on | Continuity | Disable on leave | Manager accountability | 22 Dec |
| 29 | Personas stand in for sign-in; state lives in the browser only | Public, no-login prototype | Real auth | Not multi-user | 23 Dec |
| 30 | Prototype is a standalone React/TypeScript app on Vercel with unit and browser tests | Credible, testable, always on | Static mock pages | More build time | 23 Dec |
| 31 | Secret values are never generated, stored or displayed; every simulated operation says no real system changed | Safety and honesty | Fake key strings | Less "realistic" | 23 Dec |
