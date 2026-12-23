# How Oleria and others handle access requests and API keys

> **Archived working document (original, unedited except the author line).** Written 22–23 Dec 2026 while planning. Some details were later changed; the final brief, `decision-log.md` and the app are authoritative.


Dec 22, 2026 · Prakash Bhabad

Oleria solves the two halves of the Kestrel problem in two separate product areas: Access Requests, and ownership of non-human identities (keys, tokens and service accounts). In the public pages read for this study, neither describes a person requesting a new API key. Kestrel sits where the two meet.

## What Oleria does

**Access Requests is about people getting into apps.** Oleria’s page says [more than one in four help desk tickets](https://www.oleria.com/capabilities/access-requests) is an employee asking for app access, citing a Fixify report. It names three pains: slow queues, approvers picked by whoever replies first, and grants nobody can trace later.

1. An employee picks access from a catalog, then gives [a justification and a duration](https://docs.oleria.com/governance/access-requests).
2. The request runs through [a chain of up to five steps](https://docs.oleria.com/governance/approval-chains): the manager or named people, conditions, a webhook, or always approve.
3. Conditions auto-approve some requests and send others to a person. A request that matches no condition is denied.
4. Approvers can decide in email, Slack or Teams. A denial needs a reason.
5. Access is granted, then removed when its time is up. The request keeps its full history.

**Key ownership is handled separately.** Oleria describes the problem as [“NHIs take minutes to create and years to forget”](https://www.oleria.com/solutions/nhi-security/non-human-identity-inventory-ownership). It suggests an owner from the source system, the creator, group owners or usage logs, and [a person confirms it](https://docs.oleria.com/release-notes). When an owner leaves, ownership passes to their manager.

## What other players do

| Player | Problem they target | How they solve it | Lesson for Kestrel |
| --- | --- | --- | --- |
| [Opal](https://www.opal.dev/blog/paladin-access-decisions-machine-speed-human-judgment) | Reviewers either approve blindly or become a bottleneck | An AI reviewer approves clear requests and escalates vague ones, saying what is missing | Ask for a specific reason up front, because vague reasons cause the most escalations |
| [ConductorOne (C1)](https://www.c1.ai/products/access) | People keep access they no longer need | Auto-approves within policy, expires access, and has a [separate emergency policy](https://conductorone.com/docs/product/manage-access/emergency) | Give urgent requests their own route, not a faster version of the normal one |
| [Lumos, as used at GitLab](https://handbook.gitlab.com/handbook/security/corporate/systems/lumos/ar/) | Requests need several approvals and manual setup | Gets approval from the manager and the system owner in Slack; approvers can edit a request | Let the approver narrow access instead of only approving or declining |
| [Oasis](https://www.helpnetsecurity.com/2025/04/29/oasis-nhi-provisioning/) | Keys are created through scattered, manual processes | A new key is requested, approved, created and given an owner in one flow | The closest match to this assignment: ownership is set at creation |
| [SailPoint](https://www.sailpoint.com/products/use-case/machine-identity-owners) | Machine accounts outlive the people who made them | One accountable owner per account, plus backup owners | Supports a named owner and a backup on every key |
| [GitHub](https://docs.github.com/en/organizations/managing-programmatic-access-to-your-organization/setting-a-personal-access-token-policy-for-your-organization) | Personal tokens reach company code | Organization owners approve newer fine-grained tokens, which last 366 days at most by default | Older “classic” tokens skip approval unless restricted, so an open side door defeats the process |
| [Slack](https://slack.com/help/articles/9487088123411) | Admins cannot review every app by hand | Admins rate each permission low, medium or high risk, and rules approve or deny on that rating | Supports risk levels set once by the tool admin, not judged per request |

[Astrix](https://www.cisco.com/site/us/en/about/corporate-development/acquisitions/astrix/index.html) also inventories and secures keys. Cisco announced its intent to buy it in May 2026.

## Numbers worth knowing

These come from vendors, so treat them as indicative.

- Opal saw a [15-minute median approval time](https://www.opal.dev/blog/paladin-access-decisions-machine-speed-human-judgment) across about half a million requests. At one organization, 10% of requests took more than 92 hours. The slow tail matters as much as the median.
- In the same data, 43.5% of granted access went unused for more than 90 days. In the Kestrel mock data, 9 of 35 keys (26%) are unused for more than 6 months.
- GitGuardian found that over [64% of leaked credentials confirmed valid in 2022](https://blog.gitguardian.com/the-state-of-secrets-sprawl-2026/) still worked in January 2026. Finding a key does not mean someone turns it off.

## What this means for the Kestrel design

**Already supported by the market:** auto-approval for low-risk requests, expiry by default, approval in Slack, and a named owner with a backup.

**Where the design can stand out:**

- **Check for an existing key first.** None of the pages read describe this. Lisa’s request (R-3) should lead to taking over K-013, not to a second key.
- **Make the owner part of the request.** Most key products find owners afterwards. Kestrel can collect the owner and backup before the key exists.
- **Show what breaks before turning a key off.** K-003 runs every production deploy and has no owner, so automatic expiry alone would be dangerous.
- **Treat no match as “ask a person”.** Oleria’s conditional step denies unmatched requests. At Kestrel, a surprise denial would push engineers back to the two-minute personal key.

**One risk in the current plan:** Sana’s emergency key (R-4) expires after 24 hours, but the on-call sync needs a key permanently. The next-day review must replace or convert it before it expires, or paging breaks again.

## Recommendation: who approves a standard production key

The manager confirms the work is real, and the tool admin decides the access level.

- **Each answers what they know.** The [NHI Management Group](https://nhimg.org/faq/what-is-the-difference-between-manager-reviews-and-application-owner-reviews/) splits it the same way: managers judge business need, and application owners judge whether the permission level fits.
- **Real processes do this.** GitLab asks both the manager and the system owner. GitHub leaves token approval to the organization owners who run the tool.
- **Ask both at the same time.** Steps in sequence add up their waits, which is how a process drifts towards 5 days.
- **Give the manager’s yes a consequence.** The manager inherits the key if its owner leaves, as in Oleria’s ownership model. That makes it harder to approve without reading.

The cost is a second person on every standard request. If that proves slow, the first thing to try is notifying the manager instead of asking.

## Limits of this study

It is based on public product pages, documentation and vendor blogs, not on using the products. A feature not mentioned here may still exist.
