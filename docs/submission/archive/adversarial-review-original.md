# Kestrel adversarial review

> **Archived working document (original, unedited except the author line).** Written 22–23 Dec 2026 while planning. Some details were later changed; the final brief, `decision-log.md` and the app are authoritative.


Dec 22, 2026 · Prakash Bhabad

## Verdict

**The biggest gap isn’t in the question bank: the prototype doesn’t exist yet.** Phase 6 asks to audit the prototype and its source code, but there is nothing to test. Any claim that a journey “works” would be invented. The prototype is half the submission and has not been started. About 18 hours remain, and it’s midnight in India. Everything below is ranked by whether it helps ship the prototype and the brief by 5 PM.

**What this review covers.** It has 65 questions across the 20 domains (A to T), each checked against the actual text of brief v2, not against our strategy notes. The “Brief” column means: Yes (stated in the brief), Partial (implied or only in notes), or No. The “Proto” column says whether the *planned* prototype should show it. Nothing is marked as demonstrated.

**Second-biggest finding.** The brief never says what happens when a key leaks, even though the 3-day leak is the incident that started all of this. The word “leak” appears only in the Problem section and in one limitation.

**Third.** The brief aims for security to see under 10% of requests. But 13 of the 35 keys in our own sample (37%) are high-risk. A sharp reviewer will set those two numbers side by side.

Phases 2 to 5 (privacy, security, reliability, state machine) are answered question by question in the bank. The full matrices for them are proposed as part of the changes, not written yet, as the prompt asked.

## Question bank: A to F

| # | Question | Why they’d ask | Brief | Proto | What’s missing | Sev | Recommended answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A1 | Why not just enforce the CTO’s rule as an approval gate? | Tests whether you understood the real problem | Yes | No | Nothing | P2 | A gate slower than 2 minutes gets bypassed. The request is a registration; only exceptions need approval |
| A2 | The 600 old keys hold most of the risk. Why launch the new-key path first? | Tests prioritisation judgment | Partial | No | Why waves wait until after launch | P1 | Waves need owner fields and a working path to exist first. Wave 1 (3 critical keys with no owner in the sample) starts right after launch |
| A3 | How do you know engineers bypass because of delay, not preference? | Tests evidence vs assumption | Yes (assumption) | No | How to validate it | P1 | It’s suggested by the 5-day vs 2-minute numbers. Validate with 5 engineer interviews and the first post-launch bypass rate |
| A4 | What ships in the first 30 days? | “Build first” lists 8 items, which reads like everything | Partial | No | Order inside the MVP | P1 | Weeks 1–2: registry, required fields, low-risk catalog for 2 tools. Weeks 3–4: routing in Slack and the emergency path. Sweep runs manually at day 30 |
| B1 | Why is the requester primary and not security? | Persona reasoning | Yes | No | Nothing | P2 | Only requesters have a faster alternative; every other role depends on them using the path |
| B2 | Why would a tool admin build bundles and answer within 4 hours? | Incentives of a non-user approver | No | No | Admin incentive | P1 | A bundle is built once and removes per-request work; admins stop finding unknown keys in their tool. Answer times per admin are visible to IT. This is an assumption |
| B3 | Can someone approve their own request, for example a tool admin requesting a key for their own tool? | Separation of duties; tool admins create keys today | No | No | A self-approval rule | **P0** | Nobody approves their own request. It goes to the backup approver (second admin, or the manager’s manager) |
| B4 | What does IT actually do? | “Runs the catalog” is vague | Partial | No | IT’s tasks | P2 | Runs the registry, handles requests that match no bundle when the tool admin is IT, and chases issuance failures |
| C1 | What personal data does the system store? | Data minimisation | No | No | Field list and purpose | P1 | Name, work email, team, manager and active/left status (from HR), plus request history. No personal data beyond what routing needs |
| C2 | Who can see whose keys and requests? | Access boundaries | No | Yes | A role matrix | P1 | Requester: own keys and requests. Manager: their reports’. Tool admin: their tools only. Security: everything, read-only. IT: everything for operations |
| C3 | Could the purpose field contain customer data or a pasted secret? | Free text leaks data | No | Yes | Field guidance | P1 | A hint under the field (“describe the system, not the data”) and a warning if the text looks like a key |
| C4 | Is the secret ever shown in the web app or in Slack? | The easiest way to leak again | No | Yes | An explicit rule | **P0** | Never. Screens show the key ID and last 4 characters only. Delivery is out of scope |
| C5 | What happens to a leaver’s data? | Retention | No | No | Retention approach | P2 | Records stay for audit under Kestrel’s existing policy (not invented here). Ownership moves to the backup |
| D1 | Can a manager approve for people outside their reporting line? | Authorization scope | No | Yes | Scope rule | P1 | No: only for their direct and indirect reports |
| D2 | Can a tool admin see or approve keys for tools they don’t run? | Least privilege for approvers | No | Yes | Scope rule | P1 | No: only their tools |
| D3 | Could whoever edits bundles mark an admin bundle as low risk, so it’s issued instantly? | The whole fast path trusts bundle labels | No | No | Who controls risk levels | **P0** | The High threshold (admin, sensitive data, org-wide scope, no end date) is a fixed system rule a bundle can’t override. Bundle changes are logged and shown to security |
| D4 | Who can transfer a key’s ownership? | Unauthorised transfer | No | Yes | A transfer rule | P1 | The new owner must accept. The tool admin confirms for high-risk keys. Every transfer is logged |
| E1 | A key leaks tomorrow. What happens in the first 15 minutes? | It’s the incident that started this | **No** | Yes | A leak-response flow | **P0** | Search by key ID shows the owner, backup, tool admin and dependencies. Security or the tool admin revokes at once. A leak is the one case where a key with dependencies is revoked without waiting, deliberately and with the owner paged |
| E2 | An employee’s account is compromised and requests keys | Account takeover | No | No | Assumption | P2 | Sign-in is SSO with MFA (assumed). High-risk needs 2 people, and low-risk bundles are read-only |
| E3 | Someone fakes an emergency to skip review | Abuse of break-glass | Partial | Yes | Controls | P1 | Incident ID required, on-call lead approves, only predefined emergency bundles, security paged, 24 hours, reviewed. Emergency use per team reported monthly |
| E4 | An approver rubber-stamps excessive access | Approver quality | Partial | Yes | What the card shows | P1 | The card shows the requested access next to the bundle the purpose needs. The High rule is enforced by the system, not the approver |
| E5 | Personal keys can still be made in 2 minutes. Isn’t this theatre? | The bypass is still open | Yes (limitation) | No | A preventive option | P1 | Detective for now. Where a tool allows it, the tool admin can restrict personal tokens (GitHub lets organizations require approval for fine-grained tokens and restrict classic ones) |
| F1 | The owner and the backup both leave | Ownership chain breaks | No | Yes | Fallback | P1 | The owner’s manager becomes owner and the key shows as “ownership unresolved” in the tool admin’s queue until someone accepts it |
| F2 | The backup is the same person, a leaver, or never agreed | Owner coverage can be faked | No | Yes | Backup rules | P1 | The backup must be a different active employee. They’re notified and can decline, which reopens the gap |
| F3 | What’s the difference between creator, owner, business owner and tool admin? | Ownership vocabulary | Partial | No | Definitions | P2 | Creator: who made it, a historical fact. Owner: who answers for it now. Business owner: whose work it serves (often the owner’s manager). Tool admin: who controls the tool |
| F4 | Is an “expired” key actually switched off? | Policy state vs reality | Partial | Yes | States | P1 | Expired is a policy state. Revoked and verified means the tool admin confirmed it, or the next sweep no longer finds it. The UI shows both |

## Question bank: G to M

| # | Question | Why they’d ask | Brief | Proto | What’s missing | Sev | Recommended answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| G1 | The connection drops as the requester presses Submit. Was it sent? | Uncertain state is what causes double requests | No | Yes | Behaviour | P2 | Each draft gets a request ID when the form opens. Submitting again with the same ID returns the same request (idempotent), and the status page says whether it arrived |
| G2 | The requester clicks Submit twice | Duplicate requests and approvals | No | Yes | Behaviour | P2 | The button disables on click; the same request ID means one request |
| H1 | Slack is down. How do approvers decide? | The approval surface is a single point of failure | No | Yes | Fallback | P1 | The web queue is the source of truth, and Slack is only a doorway. Email goes out as a backup, and the 4-hour escalation clock keeps running |
| H2 | The approval is saved but the requester’s notification fails | Silent success looks like failure | No | Partial | Source of truth | P2 | The status page always shows the true state; notifications retry. The requester never has to trust a message |
| I1 | Approved, but the tool’s API is down and the key isn’t issued | “Approved” is not “working” | No | Yes | An “issuance failed” state | P1 | The state shows “Issuance failed”, IT and the tool admin are told, and a retry is safe because the request ID stays the same. Time-to-key keeps counting |
| I2 | Revocation is requested but the tool doesn’t confirm it | A key believed dead keeps working | No | Yes | A “revocation failed” state | P1 | State “Revocation failed”: the tool admin and security are told, and the next sweep checks. It’s never shown as revoked until verified |
| J1 | Two people request the same integration at the same moment | The duplicate check misses pending requests | No | No | Scope of the check | P2 | The duplicate check also searches pending requests: “Lisa requested this 10 minutes ago” |
| J2 | Two people claim K-013 during the legacy waves | Ownership conflicts are likely | No | Yes | Tie-break | P1 | The tool admin picks one owner; the other can become the backup. One owner per key, always |
| K1 | The manager approves and the tool admin declines | Parallel approval needs a rule | No | Yes | Decision rule | P1 | Both are needed, so a decline wins and its reason is shown. “Approve with less access” from the admin sets the final scope |
| K2 | Both admins of a tool are on leave | 1–2 admins per tool is thin | Partial | Yes | Last resort | P1 | After 4 working hours it goes to the backup approver; after 1 working day it appears on security’s list, and IT can assign a stand-in admin |
| K3 | An approver asks a question. Does the clock stop? | Time-to-key fairness | No | Yes | SLA rule | P2 | Status becomes “Needs information” and the clock pauses until the requester answers. Both times are reported |
| L1 | The on-call lead is the one who needs the emergency key | Self-approval in a crisis | No | Yes | Rule | P1 | It goes to the secondary on-call, or straight to break-glass with security paged |
| L2 | What stops break-glass becoming the normal way to get keys? | Abuse over time | Partial | No | A usage signal | P1 | Only predefined emergency bundles, a 24-hour limit, a review every time, and break-glass use per team as a supporting metric |
| L3 | The emergency key is still working after 24 hours | Time-boxing fails silently | No | Yes | State and alert | P1 | At 24 hours it becomes “Expired, revocation pending”. If the tool doesn’t confirm, it’s “Revocation failed” and security is paged |
| M1 | Expiry arrives while the renewal is waiting for approval | The normal process causes an outage | No | Yes | Grace rule | P1 | If renewal was asked for before expiry, the key stays active while it’s decided, up to 5 working days. The state shows “Renewal pending” |
| M2 | A critical key reaches its end date and the owner ignores every reminder | Policy vs outage | Partial | Yes | What state it enters | P1 | It goes to “Renewal overdue”: the key stays on, the tool admin decides within 5 working days, and security sees the list. We choose not to break production, and we say so |
| M3 | A quarterly job’s key is flagged as dormant | False positives | Partial (open question) | No | A rule | P2 | Ask how often the key will be used when it’s requested, and flag only after 2 missed cycles |
| M4 | Something breaks after a revocation | Unknown dependencies | No | No | Recovery | P1 | For legacy keys with unknown dependencies, suspend for 7 days before revoking (where the tool allows it), so it can be switched back. Restoring after a revoke means a new emergency request |

## Question bank: N to T

| # | Question | Why they’d ask | Brief | Proto | What’s missing | Sev | Recommended answer |
| --- | --- | --- | --- | --- | --- | --- | --- |
| N1 | Show me who approved K-xxx, when, why, and what they changed | Audit is the point of the process | Partial | Yes | Event list | P1 | The key history lists: requested, each decision with reason and changes, issued, renewed, transferred, revoked, and verified. Each entry has a person and a time |
| N2 | Can anyone edit or delete that history? | Tamper evidence | No | No | Rule | P2 | Append-only: corrections are new entries, never edits |
| O1 | Can owner coverage be gamed by naming anyone? | Vanity metric | No | No | Quality check | P1 | An owner counts only after they accept. Supporting metric: share of owners who answered their last reminder |
| O2 | Time-to-key looks good overall while high-risk requests wait days | Averages hide tails | Partial (by route) | No | Tail view | P2 | Report the median and the 90th percentile by route; Opal’s data showed 10% of requests over 92 hours at one company |
| O3 | How long does a bypass key go unnoticed? | The monthly sweep’s blind spot | Yes (limitation) | No | Metric | P1 | Supporting metric: median days from creation to detection, up to about 30 with a monthly sweep. That’s the case for event-triggered discovery later |
| O4 | The PDF’s incident was a 3-day trace. Where is that measured? | The outcome metric is missing | **No** | No | Metric | **P0** | Time to identify a key’s owner and dependencies from its ID. Baseline 3 days (PDF), target minutes, measured by a quarterly drill on a random key |
| O5 | Which of your metrics are leading and which are lagging? | Metric literacy | No | No | Labels | P2 | Leading: bypass rate, time-to-key. Lagging: owner coverage and trace time. Leading ones warn before outcomes move |
| P1 | Can 3 security people handle the high-risk share? | 13 of 35 sampled keys (37%) are high-risk, not 10% | **No** | No | Reconciling the data with the target | **P0** | Today’s 37% reflects no least-privilege review. Narrowing at request time (as in R-2) is what should bring security’s share down toward an illustrative 10%. If it stays above, security needs more people or the High rule needs revisiting |
| P2 | Who maintains bundles as tools change? | Catalog decay | No | No | Owner | P2 | Each tool admin owns their tool’s bundles and reviews them quarterly; IT checks that the reviews happen |
| P3 | Does this work at 5,000 employees? | Scale thinking | No | No | Statement | P2 | Volume scales with tools, not people: bundles are per tool, and approvals are scoped to approvers |
| Q1 | Can someone who doesn’t know permission names pick the right bundle? | The paved road fails if bundles are confusing | Partial | Yes | Bundle wording | P1 | Bundles are named by job (“read accounts for a dashboard”), with the technical scope shown in small print |
| Q2 | Is it keyboard and screen-reader usable? | Accessibility | No | Yes | Basics | P2 | Real buttons and labelled fields in the prototype; a full audit later |
| Q3 | When a request is declined, does the requester know what to do next? | Declines push people to bypass | Yes | Yes | Nothing | P2 | Every decline needs a reason and a suggested alternative |
| R1 | How do you roll it out? | Change management | No | No | A pilot | P1 | 4 weeks with 2 teams and the 5 busiest tools, then company-wide at the start of the quarter |
| R2 | What if engineers refuse to use it? | Adoption risk | Partial | No | A response plan | P1 | The bypass rate shows it within one sweep. Interview the people who bypassed, fix what was slow, and only then ask tool admins to restrict personal tokens |
| R3 | What will you say to the engineers on day one? | Trust | No | No | Message | P2 | “Routine keys are instant; you’ll only wait for admin-level access.” Speed first, rules second |
| S1 | What if a tool’s key list is incomplete or out of date? | The sweep trusts its inputs | Partial | No | Coverage measure | P1 | Supporting metric: share of tools reconciled this month. Stale data gets a “last synced” stamp, and nothing is revoked based on stale data |
| S2 | How does the sweep match a found key to a registry record? | Reconciliation logic | No | No | Matching rule | P2 | By the tool’s own key ID, recorded at issuance |
| S3 | Is a 35-key sample enough to claim 40%? | Statistical honesty | Yes | No | Nothing | P2 | No, and the brief says the scaled figures are estimates. The sample shows the pattern, not a measured rate |
| T1 | The request system is down during Sana’s incident | The workflow becomes the outage | No | No | Manual fallback | P1 | A written break-glass: the tool admin creates the key directly and records it within 24 hours. The next sweep catches anything unrecorded |
| T2 | The registry database is lost | Ownership is the asset | No | No | Statement | P2 | Backed up like any system of record. The sweep can rediscover keys but not their owners, which is why backups matter |

## Coverage matrix

Of 65 questions, the brief answers 7 fully and 16 partly, and doesn’t touch 42. That’s expected: a 2-page brief shouldn’t answer most of them. The real test is where each answer *should* live. Of the 42, most belong in the prototype’s states or in the interview, and only a few belong in the brief.

| Domain | Questions | Brief yes / partial / no | Worst severity | Where the answer should live |
| --- | --- | --- | --- | --- |
| A. Strategy and priorities | 4 | 2 / 2 / 0 | P1 | Brief (30-day order), interview |
| B. Personas and roles | 4 | 1 / 1 / 2 | P0 | Brief (one line on self-approval), prototype |
| C. Privacy | 5 | 0 / 0 / 5 | P0 | Prototype (no secrets, scoped views), interview |
| D. Authorization | 4 | 0 / 0 / 4 | P0 | Brief (fixed High rule), prototype role views |
| E. Security threats | 5 | 1 / 2 / 2 | P0 | Brief (leak response), prototype |
| F. Lifecycle and ownership | 4 | 0 / 2 / 2 | P1 | Prototype states, interview |
| G. Network | 2 | 0 / 0 / 2 | P2 | Prototype (disabled button), interview |
| H. Slack and notifications | 2 | 0 / 0 / 2 | P1 | Prototype banner, interview |
| I. Tool integration | 2 | 0 / 0 / 2 | P1 | Prototype states |
| J. Concurrency | 2 | 0 / 0 / 2 | P1 | Interview |
| K. Approval and escalation | 3 | 0 / 1 / 2 | P1 | Prototype (both decisions shown) |
| L. Emergency | 3 | 0 / 1 / 2 | P1 | Prototype (Sana’s journey) |
| M. Expiry and revocation | 4 | 0 / 2 / 2 | P1 | Prototype key record |
| N. Audit | 2 | 0 / 1 / 1 | P1 | Prototype key history |
| O. Metrics | 5 | 1 / 1 / 3 | P0 | Brief (trace-time outcome) |
| P. Scale and operations | 3 | 0 / 0 / 3 | P0 | Brief (37% vs 10%) |
| Q. Usability | 3 | 1 / 1 / 1 | P1 | Prototype |
| R. Rollout | 3 | 0 / 1 / 2 | P1 | Interview, one brief line if room |
| S. Data quality | 3 | 1 / 1 / 1 | P1 | Interview |
| T. Continuity | 2 | 0 / 0 / 2 | P1 | Interview |
| **Total** | **65** | **7 / 16 / 42** | 6 P0, 36 P1, 23 P2 |  |

## The ten most dangerous gaps

They are ranked by how likely a reviewer is to find them, multiplied by how much damage that does to the submission.

1. **There is no prototype yet.** It’s half the deliverable, and the PDF says the design must work “including the hard cases in your data”. Every hour spent on review documents is an hour not spent here.
2. **The brief never says what happens when a key leaks (E1), and doesn’t measure trace time (O4).** The 3-day trace is the story the whole assignment opens with. A reviewer will ask, “So what happens next time?” Right now the brief can’t answer.
3. **Our data contradicts our target (P1).** We aim for security to see under 10% of requests, yet 37% of our sampled keys are high-risk. Either we explain why new requests will look different (narrowing at request time) or the target looks naive.
4. **Nobody stops self-approval (B3, L1).** Today tool admins create keys in their own tools. If the same admin approves their own request, the process adds nothing. This is the first thing a security architect checks.
5. **Whoever labels bundles controls the fast path (D3).** If a bundle editor can mark admin access as low risk, it’s issued instantly with no review. The High threshold must be a fixed rule that bundles can’t override.
6. **The prototype could show a secret (C4).** One screen with a realistic-looking key string would undercut the whole design in a screenshot. Show the key ID and last 4 characters only.
7. **“Approved”, “working”, “expired” and “off” are blurred (F4, I1, I2, L3).** A key that is expired but still working is exactly how the 600 happened. The UI needs distinct states, and “revoked” only after verification.
8. **“Never switch off a critical key” has no state (M1, M2).** Without a visible “renewal overdue” state with a named decider and a deadline, the rule is a slogan, and end dates become optional for anything labelled critical.
9. **Ownership quality can be faked (F1, F2, O1).** A backup who never agreed, or the same person twice, makes the coverage metric look perfect while traceability stays broken.
10. **The workflow becomes the outage (H1, T1).** If Slack or the request system is down during Sana’s incident, there’s no stated path. A written manual break-glass, caught by the next sweep, closes this cheaply.

## Prioritisation

Severity follows the prompt’s rule: user impact, security risk, production impact, likelihood, relevance to the assignment, and effort. Technical interest alone doesn’t make something P0.

**P0: fix before submission (7)**

| Item | Fix | Where |
| --- | --- | --- |
| Prototype missing | Build it | Prototype |
| E1 leak response | One short paragraph | Brief + prototype key record |
| O4 trace-time outcome | Fold into the ownership metric row | Brief |
| P1 37% vs 10% | One sentence reconciling them | Brief |
| B3 self-approval | One rule | Brief + approver screen |
| D3 fixed High rule | One rule | Brief |
| C4 no secrets shown | Show key ID and last 4 only | Prototype |

**P1 to show in the prototype (19).** These are the hard cases the PDF grades, and each costs one state or one line on an existing screen:

- Role-scoped views: C2, D1, D2.
- Approver card shows requested vs needed access: E4.
- Both decisions visible, and decline wins: K1.
- Key states: issuance failed (I1), renewal pending (M1), renewal overdue (M2), revocation pending, revocation failed (I2, L3), revoked and verified (F4).
- Backup must be a different, active person who is notified: F2.
- Transfer needs acceptance: D4, J2.
- Emergency with on-call approval, 15-minute fallback and an incident ID: E3, L1.
- “Slack unavailable” banner pointing to the web queue: H1.
- Key history: N1.
- Hint on the purpose field: C3.

**P1 to cover in the interview document, not built (17):** A2, A3, A4, B2, C1, E5, F1, K2, L2, M4, O1, O3, Q1, R1, R2, S1, T1, plus the full privacy role matrix and the state machine. The state machine drives the prototype’s states either way.

**P2: interview question bank only (23):** A1, B1, B4, C5, E2, F3, G1, G2, H2, J1, K3, M3, N2, O2, O5, P2, P3, Q2, Q3, R3, S2, S3, T2.

## Exact changes proposed

Nothing below has been changed yet. Each item says where it goes.

### Brief: 5 targeted edits, still 2 pages

To make room, the “Legacy waves” paragraph becomes one line, and the Priorities “Why” line is merged into “Known limitation”.

1. **Leak response**, added to “Working to turned off”: *“Leaked: searching the key ID shows owner, backup, tool admin and dependencies at once. Security or the tool admin revokes immediately and the owner is paged. A leak is the one case where a key with dependencies is revoked without waiting: a deliberate decision, never an automatic one.”*
2. **Trace time folded into the ownership metric.** The row becomes “Traceability (outcome): (a) time to find a key’s owner and dependencies from its ID, baseline 3 days (PDF), target minutes, checked by a quarterly drill; (b) named-owner coverage 21/35; (c) backup coverage 0/35.” That keeps 3 metric rows.
3. **37% vs 10%**, added to the High route: *“13 of 35 sampled keys (37%) are high-risk today. Narrowing at request time, as in R-2, is how security’s share should fall toward an illustrative 10%.”*
4. **Guardrails line**, added to Rules: *“Nobody approves their own request. The High threshold is a fixed rule that bundles can’t override, and bundle changes are logged for security. Secrets are never displayed. Each role sees only its own scope.”*
5. **States line**, added to Rules: *“Approved is not issued; expired is not revoked. A key counts as off only once revocation is verified. A critical key past its end date stays on as ‘renewal overdue’, and its tool admin decides within 5 working days.”*

### Prototype: one static page with a role switcher and no sign-in

Roles: requester, manager, tool admin, security, and on-call lead. Screens:

1. My keys and requests (requester home).
2. New request: pick a tool and a job-named bundle.
3. Duplicate check: K-013 offered to Lisa, with “take over” or “request a new key with a reason”.
4. Form: purpose (with hint), environment, owner, backup (validated as a different active person), end date, and the route preview.
5. Status timeline: submitted, decided, issued or issuance failed.
6. Approver card (Slack mock) and web detail: requested vs needed access, risk reasons, the other approver’s decision, and buttons for approve, approve with less, ask, and decline. Self-approval is blocked. There’s also a “Slack unavailable” banner variant.
7. Emergency: incident ID, the on-call lead’s one tap, a 15-minute fallback simulated with a button, security notified, and a review task.
8. Key record: owner, backup, end date, states (active, renewal pending or overdue, revocation pending, failed or verified), history, transfer with acceptance, and leak response.
9. Security view: high-risk requests, the bypass queue and the legacy queue, kept separate.

The 4 Table B journeys are clickable end to end. Secrets show as an ID and the last 4 characters only.

### Documents

- The decision log gets entries for every P0 change (previous decision, challenge, update, trade-off).
- The interview defence document is written after submission. It covers each P0, the 17 interview P1s and the 8 general questions, with 30- and 90-second answers.

### Decisions needed from Prakash

1. **Leak exception:** may a key with production dependencies be revoked immediately when it has leaked? I recommend yes, as a deliberate decision by security or the tool admin.
2. **Metrics:** fold trace time into the ownership row, which I recommend, or add a fourth metric beyond the PDF’s 2 to 3.
3. **Timing:** may I start building the prototype tonight, so it’s ready for your review at 9 AM? I recommend yes. Doing it at 10:30 AM leaves no time to test.
