# Kestrel assignment: plan and decision log

> **Archived working document (original, unedited except the author line).** Written 22–23 Dec 2026 while planning. Some details were later changed; the final brief, `decision-log.md` and the app are authoritative.


Dec 22, 2026 · Prakash Bhabad

## What to keep, cut and change in the master prompt

The prompt is about 3 times larger than the time left, and part of it works against how we will be graded. At 11:30 PM IST on 22 Dec, about 18 hours remain, and about 9 of them are working hours. The PDF budgets 8 to 10 hours for the whole assignment, and the graders see only a 2-page brief and a prototype.

**The PDF’s own grading is the rubric.** The PDF lists 5 things it looks at: understanding the problem, judgment, the design, measuring success, and clarity. It also says: *“We’re not looking for visual polish or security knowledge.”* The prompt’s rubric gives 15% to technical feasibility and terminology. That pulls hours toward the one thing the graders said they won’t reward. So technical depth is interview preparation, not brief content.

| Prompt item | Verdict | Evidence |
| --- | --- | --- |
| Glossary of 15 concepts (IGA, NHI, JML, ABAC and more) | Cut to 5, and only where they change a design choice: orphaned, dormant, least privilege, joiner-mover-leaver, attestation | No space in 2 pages; the PDF says no security knowledge is needed |
| Table A rebuilt at 30 rows with 15 fields | Keep the 35-row sheet and add 3 columns | 35 is inside the PDF’s 25 to 40; it already covers all 5 required cases; a rebuild costs about 1 hour for no gain |
| RICE scores | Replace with impact vs effort and must-have vs later | RICE needs reach and confidence, and both would be invented for a fictional company. The prompt itself says not to fake precision |
| Decision matrix with 7 criteria over 6 directions | Keep, but as 1 compact table in this doc, not the brief | It’s useful for the interview; the brief gets one sentence on why |
| User stories, acceptance criteria, architecture | Cut from deliverables; write business rules only | Nobody grades them, and the brief has no room. The rules go straight into the prototype’s logic |
| 21 prototype screens with empty, loading and error states | About 8 screens, plus 2 error states that matter: duplicate key found, and approver didn’t answer | The PDF asks for 2 moments; the hard cases show judgment, while loading spinners don’t |
| Interview preparation | Keep, after submission | The interview comes later; every hour before 6 PM goes to the deliverables |
| Running decision log and progress tracker | Keep, in this doc | It’s cheap and it is the interview script |

## Evaluation of the Five Whys and C+B+E

**The Five Whys hold, with one step reworded.** Steps 1, 2, 4 and 5 follow from the PDF. Step 3 says “creating a key has almost no friction”. That points toward adding friction, which the PDF warns against: *“If the new process is slow, people will go around it.”* The real gap is that creating a key **records nothing**. Reworded: “Creating a key records no owner, purpose or end date, and abandoning it costs nobody anything.”

**The 40-versus-600 point is right and can be made sharper with our sample.** In Table A, 14 of 35 keys (40%) have no owner. Scaled to 600, that’s about 240 unowned keys that a gate on new keys never touches. A perfect gate adds 40 owned keys a month. After a full year, those 240 unowned keys are still there.

### The three biggest weaknesses

1. **C+B+E is three products, not a choice.** The PDF grades *“clear choices about what to build first and what to leave out.”* Recommending all three at once reads as not choosing. The fix is sequencing: what ships at launch, and what waits and why. That is the first decision to make (row 7 of the log).
2. **“Unregistered keys must not stay active” collides with our own data.** In Table A, 10 of 35 keys have something important depending on them, and 3 of those have no owner. K-003 runs every production deploy. On launch day every legacy key is “unregistered”, so a strict rule would switch off releases. The rule has to be: unregistered keys get a deadline and an owner search. A key with dependencies goes to the tool admin; it is never switched off automatically.
3. **There’s no way yet to see the process failing.** The failure metric everyone will reach for is the bypass rate: new keys created outside the process. That number needs discovery, meaning B. So B is not a nice-to-have. In its lightest form, a monthly sweep like the one security already ran, it is **how we measure whether C works**. That reframes B from “a safety net” to “the failure alarm”, and it’s a stronger argument for the brief.

**Verdict:** keep C+B+E as the direction, and change its story. C is the launch, a light B is the measurement, and E’s legacy cleanup is explicitly later. E’s parts that cost nothing, an owner, a backup and an end date on every new key, go into C from day one.

## Oleria’s product philosophy

Read together, Oleria’s public pages suggest a loop (our summary, not their wording): **see** who and what has access, **understand** who owns it and why, then **fix** it with a person in the loop. Our design should speak that language without claiming to rebuild Oleria. The full study is in [How Oleria and others handle access requests and API keys](https://claude.ai/artifact/LUj8RyxnNnJ3WzWczdxytX).

| Statement | Type | Source |
| --- | --- | --- |
| Access Requests: catalog, justification and duration, approval chains of up to 5 steps, approval in Slack, Teams or email, and access removed when its time is up | Verified Oleria | [Access requests docs](https://docs.oleria.com/governance/access-requests), [approval chains](https://docs.oleria.com/governance/approval-chains) |
| In a conditional step, a request that matches no condition is denied | Verified Oleria | [Approval chains](https://docs.oleria.com/governance/approval-chains) |
| “NHIs take minutes to create and years to forget”; owners are suggested from signals and confirmed by a person | Verified Oleria | [NHI inventory and ownership](https://www.oleria.com/solutions/nhi-security/non-human-identity-inventory-ownership), [release notes](https://docs.oleria.com/release-notes) |
| When an owner leaves, ownership passes to their manager | Verified Oleria | [Release notes](https://docs.oleria.com/release-notes) |
| Risk levels per permission, auto-approval within policy, a separate emergency route, a named owner with backups | Industry practice | Slack, ConductorOne, SailPoint (in the study) |
| Duplicate-key check before issuing; owner and backup captured at request time; dependencies shown before switch-off; no match goes to a person | Our decisions | None of the public pages read describe these |
| Kestrel engineers bypass because of delay, not preference | Assumption | Suggested by the PDF’s 5-day and 2-minute numbers, not proven |

The study read only public pages. A feature not listed there may still exist, so the brief should never say “Oleria doesn’t do X”.

## Roadmap to 23 Dec, 6:00 PM IST

The plan aims to submit by 5:00 PM, which leaves an hour of buffer. Each milestone ends with a decision from Prakash and a short critique from Claude.

1. **Tonight, until about 1:00 AM: lock the direction.** Decide the launch scope (below). Phase 1, users and problem, is drafted here for review. Claude adds the 3 missing columns to the mock data.
2. **9:00 to 10:30 AM: brief, first draft.** Claude drafts the 6 sections at 2 pages, and Prakash edits. The metrics, including the failure alarm, are settled here.
3. **10:30 AM to 2:30 PM: prototype.** It’s one static web page with no sign-in: about 8 screens with a role switcher, and the 4 Table B requests as clickable scenarios. It’s deployed to a public link (GitHub Pages or Netlify, to confirm).
4. **2:30 to 4:00 PM: consistency pass.** Every number in the brief must match the sheet and the prototype. Then the AI disclosure, and the PDF export checked at 2 pages.
5. **4:00 to 5:00 PM: Prakash does a final read, then the reply-all email.**
6. **After submission: interview preparation.** That covers the question bank, the concept explanations and practice answers.

## Mock data approach

The mock data sheet stays as the base: 35 keys and 4 requests, with every required case. Three things change.

- **Table A gets 3 columns.** *Business criticality* comes from “what depends on it”. *Expiry date* is “none” for every legacy key, and that is itself a finding: 35 of 35 keys never end. *Proposed action* is one of keep, assign owner, narrow, merge, or retire after a dependency check.
- **The risk rule is written down, so it’s not an arbitrary score.** High means admin rights or sensitive data (finance, HR, customer data). Medium means it can write. Low means read-only on non-sensitive data. Anyone can re-derive the levels from the columns.
- **Table B gets 5 fields:** business impact, existing alternatives, required approvals, final decision and the reason. The 4 requests already match the prompt: Salesforce dashboard read, GitHub admin, a duplicate sync, and the PagerDuty emergency.

The sheet’s numbers that the brief will use: 40% of keys have no owner, 20% have a creator who left, 26% are unused for over 6 months, 31% have admin access, 2 pairs do the same job, and 3 of 10 critical keys have no owner. They are labelled as a sample of the 600, never as Kestrel’s real figures.

## Decision log

| # | Decision | Reason | Alternatives considered | Trade-off or risk | Status |
| --- | --- | --- | --- | --- | --- |
| 1 | The real problem is unowned, unseen keys; approval is a means, not the goal | The 3-day leak was an ownership failure, not an approval failure | “Unapproved keys” as the problem | Must still honour the CTO’s request mandate | Decided, 21 Dec |
| 2 | Mock data: 35-key sheet plus Prakash’s environment, risk and status columns | It meets every PDF case and is inside 25 to 40 | Prakash’s 30-key CSV; a fresh 30-row rebuild | None material | Decided, 21 Dec |
| 3 | Web is the system of record; Slack is where approvers decide | Approvers already live in Slack; Opal reports a 15-minute median approval there | Slack only; web only | The prototype mocks Slack inside the web page | Decided, 21 Dec |
| 4 | Standard keys: the manager confirms the need and the tool admin sets the access, asked at the same time | Each answers what they know; asking in parallel avoids adding up waits | Manager alone; tool admin alone; one after the other | A second person on every standard request | Decided, 22 Dec |
| 5 | Legacy keys are their own workstream and don’t gate the launch | Cleanup first would delay the new process | Clean up first, then launch | The 600 stay risky for longer | Decided, 21 Dec |
| 6 | No finding switches a key off automatically; keys with dependencies go to the tool admin | K-003 shows that switching off blindly stops releases | Disable on discovery; allow on discovery | Slower than an instant disable | Decided, 22 Dec |
| 7 | Launch scope: paved road plus a monthly sweep for bypass | Measuring bypass needs discovery | All of C+B+E at launch; paved road alone | Legacy keys are handled in waves, not at once | Decided, 22 Dec |
| 8 | Sweep findings go through detection, investigation and remediation, each with a named person, into a queue | Finding 600 keys didn’t tell anyone who should act | One security-owned list | Owners get queue items to handle | Decided, 22 Dec |
| 9 | Impact vs effort instead of RICE | Reach and confidence would be invented for a fictional company | RICE | Less precise-looking | Decided, 22 Dec |
| 10 | Two workstreams: new-key governance, and legacy remediation prioritised by risk signals in waves | Queuing all 600 would overwhelm the team; ignoring them leaves risk in place | Queue everything; freeze legacy entirely | Lower-risk legacy keys wait longest | Decided, 22 Dec |
| 11 | Full shutdown lifecycle in the MVP: expiry reminder, renewal, backup takeover, dependency check, revocation decision, deactivation confirmed, audit history. The technical revocation itself is out of scope | The PDF asks for “working to turned off” | End date only | Bigger MVP | Decided, 22 Dec |
| 12 | Separate duplicate and emergency paths; emergency is fast, time-bound, justified, audited and reviewed after the incident | R-3 and R-4 need different handling from routine requests | One path with exceptions | Two more screens in the prototype | Decided, 22 Dec |
| 13 | Preventive controls (request, catalog, end date) are separate from detective controls (monthly sweep); the gap between sweeps is a stated limitation | A monthly sweep can’t stop a leak between scans | Claim the sweep prevents bypass | Event-triggered discovery left for later | Decided, 22 Dec |
| 14 | Adoption and bypass targets (90%, about 4 a month) are labelled as illustrative targets, not facts | No real Kestrel data exists | State them as findings | None | Decided, 22 Dec |

## Phase 1: users, roles and problem

**The requester is the primary user, even though the CTO started this.** The requester is the only person who can make the process fail, by going around it in 2 minutes. Security is the main beneficiary of the data the process creates. The CTO is the sponsor, and IT runs the process.

| Who | Role type | What they need | Pain today | What they decide | They’d call it a success when |
| --- | --- | --- | --- | --- | --- |
| Engineers and analysts | Primary user | A working key today, without learning a policy | A 5-day IT process, or a 2-minute personal key with no record | What the key is for, who backs them up, and whether to take over an existing key | Getting a key is as quick as making one themselves |
| Managers | Approver | To vouch for real work without judging permissions | Not asked at all today | Whether the work is real | Approving takes one tap and is rarely needed |
| Tool admins (1 to 2 per tool) | Approver and administrator | To know which keys exist in their tool and what each can do | Keys appear in their tool unannounced | The access level, and the bundles in the catalog | Their tool has no keys they can’t explain |
| Security (3 people) | Secondary user and exception approver | To answer “what is this key and who can turn it off” in minutes | 600 keys found, most unexplained; 3 days to trace a leak | High-risk requests only | They see under 10% of requests, and every leak is traced in minutes |
| IT | Operator | A process that doesn’t become another ticket queue | Owns today’s 5-day reputation | Nothing; they run the catalog and the long tail | Fewer access tickets, not more |
| CTO | Sponsor | Proof that every key goes through a request, without slowing engineering | No answer to “how many keys do we have and who owns them” | The policy | The board question has an answer, and engineers don’t revolt |

**Problem statement (draft for the brief).** Kestrel’s engineers create about 40 keys a month, and nothing records who owns them, why they exist or when they should end. In a sample of 35 of the 600 keys found, 40% have no owner, 20% were made by people who have left, and none has an end date. When one leaked, it took 3 days to learn what it could reach. Any fix has to be faster for engineers than the 2-minute workaround, or they will skip it.

**Jobs to be done**

- Requester: *When my integration needs another tool, I want a key that works today, so I can ship without waiting on a ticket.*
- Security: *When a key leaks or looks wrong, I want to know what it reaches and who owns it within minutes, so I can contain it.*
- Tool admin: *When someone needs access to my tool, I want them to take the smallest access that works, so my tool doesn’t collect over-powered keys.*

**A question for you to defend in the interview:** if security benefits most, why isn’t security the primary user? My answer is above, but you should be able to say it in your own words.

## Milestone 2: product strategy

**Outcome.** When a key leaks, Kestrel knows what it reaches and who can turn it off within 15 minutes instead of 3 days, and getting a key is no slower than making one yourself. The process is a means to that outcome. Approval counts are not the goal.

**Principles**

1. **The fast path is the compliant path.** If a routine key takes longer than the 2-minute workaround, the design has failed.
2. **Ownership before access.** No key exists without a person, a backup, a purpose and an end date.
3. **People decide what they know.** Managers judge the need, tool admins judge the access, and security sees only the exceptions.
4. **Never switch off blind.** What depends on a key is shown before it goes off, and keys that something depends on go to a person.
5. **Measure failure, not usage.** A busy process can still be bypassed.

**Why the requester is the primary user.** The requester is the only stakeholder with a cheaper alternative: a personal key in 2 minutes. The PDF names the risk directly: *“If the new process is slow, people will go around it.”* Every other role depends on requesters using the process. Approvers only see what requesters submit, and security’s record is only as complete as the requests. Security is the main *beneficiary*, and a secondary user through the sweep findings below. The CTO is the sponsor who sets the policy but doesn’t use the product day to day.

### Detection, investigation and remediation are three separate jobs

Each monthly sweep finding goes through three stages, owned by different people. Security found 600 keys last month, but finding them didn’t tell anyone who should act.

| Stage | Question it answers | Who | Output |
| --- | --- | --- | --- |
| Detection | Which keys break a rule? | The sweep, automatic. Security reads the summary | A finding: a key not created through a request, no owner, unused over 90 days, more access than its bundle, or doing the same job as another key |
| Investigation | Who is accountable, what is it for, and what depends on it? | The creator if still at Kestrel, otherwise the tool admin | Confirmed owner, purpose and dependencies |
| Remediation | What should happen to it? | The owner acts and the tool admin confirms | One of: register it (pre-filled request), narrow it, merge it, transfer it, or retire it after a dependency check |

Every finding enters the queue with an accountable person, a recommended action and a due date of 14 days. **No finding switches a key off automatically.** A key with production dependencies can only be retired by its tool admin, after its replacement works.

## Where the five priorities fall short

The direction is right. Four gaps would cost points or break the plan.

1. **The first sweep would flood the queue with the 600 legacy keys.** On day one, every legacy key counts as “created outside the workflow”. In our sample of 35, the first sweep finds 35 unregistered keys, 14 with no owner, 9 unused for 6 months, 11 with admin rights and 2 duplicate pairs. Scaled up, that’s about 600 queue items for owners and 3 security people. That is bulk remediation under another name, which you chose to defer. **Fix:** the launch date sets a baseline. The legacy 600 are recorded but not put in the queue. The MVP sweep only queues keys created *after* launch outside the process, plus changes to registered keys, such as one going unused. As an illustrative target, not a fact: if 90% of the roughly 40 new keys a month used the process, that would be about 4 bypass items a month.
2. **Turning keys off is missing from the list.** The PDF asks how a key goes “from working to turned off”. An end date alone doesn’t answer that. **Fix:** add a sixth MVP item: a renewal reminder before the end date, the backup taking over when an owner leaves, and switch-off with what depends on the key shown first. All three are small and reuse the owner and backup fields from item 2.
3. **The emergency route isn’t named.** Request R-4 needs a key within the hour, and “routing for exceptions” reads as more approvals, which is the opposite. **Fix:** name the emergency route inside item 3, with a 24-hour key and an automatic follow-up request.
4. **The duplicate check isn’t named.** Request R-3 depends on it, and it’s the cheapest way to cut key count. **Fix:** make it explicit in item 1, at the moment of request. It’s not the same as the sweep’s duplicate detection, which is deferred for legacy keys.

**A question to defend:** a reviewer may ask, “Isn’t a monthly sweep too slow? A bypass key could leak on day 2.” The honest answer is that the sweep measures and corrects behaviour. It doesn’t prevent a leak. Leak response relies on the kill switch and owner lookup, which only work for registered keys. That’s why the fast path has to win.

## MVP by impact vs effort

Impact means how much an item moves the outcome: leaks traced in minutes, without engineers going around the process. Effort is a relative guess for a small team, not an estimate. Both are judgments, and the reason is written down so either can be challenged.

| Item | Impact | Effort | Why | Phase |
| --- | --- | --- | --- | --- |
| Owner, backup, purpose and end date required on every key | High | Low | It’s the root cause, and it’s just 4 required fields | MVP |
| Catalog of bundles, with low-risk keys issued at once | High | Medium | It’s what beats the 2-minute workaround. Start with the 5 tools in Table A that have the most keys; tool admins define the bundles once | MVP |
| Duplicate check at request time | Medium | Low | A lookup by tool and access; R-3 shows it removes a key instead of adding one | MVP |
| Risk routing: manager and tool admin at the same time, security only for high risk, decided in Slack | High | Medium | Keeps security under 10% of requests and avoids adding up waits | MVP |
| Emergency route: 24-hour key plus an automatic follow-up request | High | Low | Incidents are when bypass pressure peaks (R-4) | MVP |
| Escalation after 4 working hours with no answer | Medium | Low | One silent approver is how a process drifts back to 5 days | MVP |
| Lifecycle: renewal reminder, backup takes over when owner leaves, switch-off with dependencies shown | High | Medium | The PDF’s “turned off” half; needs a leaver signal from HR or the identity provider | MVP |
| Status page and key record | Medium | Low | Requesters see who is deciding; security looks up an owner in one search | MVP |
| Monthly sweep of new keys made outside the process, plus a queue | High | Medium | The only way to measure bypass. Can start as a manual export from each tool’s admin page | MVP, light |
| Claim campaign for the 600 legacy keys | High | High | Needed, but it would delay launch, and it needs the owner fields to exist first | Phase 2, starting with the 3-in-10 critical keys with no owner |
| Regular access certification for all keys | Medium | High | The end date already forces a review at renewal | Phase 2 |
| Automatic key creation in each tool | Medium | High | The PDF puts technical creation out of scope | Out of scope |
| Risk scoring and analytics dashboards | Low | Medium | Four fixed risk levels cover 40 requests a month | Leave out |

**When Phase 2 starts.** Once bypass stays under 10% of new keys for 2 sweeps in a row, the process has earned trust. Then the legacy campaign begins, riskiest keys first.

**One assumption to state in the brief.** The sweep needs each tool’s list of existing keys. That is plausible, because security already found 600 keys this way, but we haven’t checked it tool by tool.
