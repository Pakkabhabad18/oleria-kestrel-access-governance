# How Kestrel relates to Oleria

Prakash Bhabad · 23 Dec 2026 · Oleria's capabilities below come only from Oleria's own public pages, opened on 23 Dec 2026 (links inline). Everything marked **Kestrel** is this assignment's proposal, not an Oleria feature.

## The problem in one line

Kestrel employees create API keys outside any process, so nobody can say who owns a key, why it exists or whether it is safe to turn off. The design makes the sanctioned path the fastest way to get a key, and every key leaves that path with an owner, a backup, a purpose and an end date.

## Why it sits in Oleria's domain

Oleria publicly covers both halves of this problem, as separate capabilities:

| Area | What Oleria documents publicly | What Kestrel adds (proposal) |
| --- | --- | --- |
| Access requests | A catalog of apps, roles and custom access; an approval chain per item (manager, named people, automatic, condition, webhook); "Nobody can approve their own request"; time-bound access removed "when the time is up"; approvers notified by email and Slack ([Access Requests](https://www.oleria.com/capabilities/access-requests)). The docs add a 300-character justification, a denial reason, and duration in days or hours, which may be left blank for permanent access where an item allows it ([docs](https://docs.oleria.com/governance/access-requests)) | A request whose output is a **new non-human credential**, not access for a person. Owner and backup are required at request time. A finite end date is required for every issued key, and a request with none is classified High |
| NHI inventory and ownership | Discovers NHIs "across IdPs, SaaS, cloud, code, and custom apps", including API keys and tokens. Owners are suggested "from real signals" (source system, creator, group owners, delegated access); with none found, "the NHI goes to a reviewer"; "If an owner leaves, ownership passes to their manager" ([NHI inventory and ownership](https://www.oleria.com/solutions/nhi-security/non-human-identity-inventory-ownership)) | Ownership captured **before** the key exists, so discovery finds fewer orphans. A named backup takes over before the manager does. A duplicate check at request time |
| Access reviews | Campaigns certify apps, users or groups using permissions pulled from the apps; "Rejected access is removed where it's safe, or ticketed in Jira or ServiceNow"; decisions are recorded as audit evidence. The page also shows an NHI review table with keep and remove decisions ([access review campaigns](https://www.oleria.com/solutions/iga-identity-governance/user-access-review-campaign-cross-app)) | Event-driven reviews instead of campaigns: the dormant owner check after 90 days, and renewal at the end date. Full certification campaigns are deliberately out of the MVP |
| Lifecycle | Time-bound grants expire; admins can revoke manually ([docs](https://docs.oleria.com/governance/access-requests)) | "Expired" is not "off": revocation is sent, then verified. Keys with production dependencies are never switched off automatically. Leaked-key containment can override dependencies, with an independent review |
| Risk and policy | Conditions approve routine requests and send the rest to a person ([Access Requests](https://www.oleria.com/capabilities/access-requests)) | A fixed central High rule (admin, sensitive data, org-wide scope, no end date) that bundle owners can't relabel. Risk is recalculated on the actual grant when an approver narrows it |
| Visibility and accountability | NHIs mapped alongside human identities, with activity on each ([NHI page](https://www.oleria.com/solutions/nhi-security/non-human-identity-inventory-ownership)) | A per-key accountability record: owner, backup, purpose, end date, dependencies, attestation history. A monthly bypass sweep that compares each tool's key list with the registry |

## Where it could fit

Kestrel is the point where **Access Requests meets NHI ownership**: a request flow whose result is an owned, time-bound credential, fed into the same inventory that discovery fills. In a broader governance product it would complement:

- the **catalog and approval chain**, reused for key bundles;
- **NHI discovery**, which supplies the bypass and legacy queues;
- **access reviews**, by keeping dormant and expiring keys out of campaign volume.

This is a hypothesis about fit, not a claim about Oleria's roadmap.

## Integrations a real version would need

- **Identity provider** (SSO, groups, manager chain) and an **HR leaver signal**.
- **Slack** for interactive decisions (the prototype only simulates this).
- **Per-tool APIs** to issue, list, revoke and verify keys, and to read last-used dates: GitHub, Salesforce, AWS, Snowflake, Datadog, PagerDuty, Jira, Slack, Zendesk in the sample.
- **Incident tool** for incident references, and **ticketing** for manual revocation steps.

## Outside the MVP

- Automatic key creation in each tool.
- Access certification campaigns.
- Event-triggered discovery.
- Risk scoring models.
- Any automatic disabling.

## Differences worth discussing in an interview

- Oleria's docs allow permanent access where an item is configured for it. Kestrel refuses to issue any key without an end date. That fits credentials that outlive people, but it costs renewal work.
- Oleria passes ownership to the manager when an owner leaves. Kestrel passes it to the named backup first and to the manager only when there is no backup.
