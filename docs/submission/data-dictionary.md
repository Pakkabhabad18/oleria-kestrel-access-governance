# Data dictionary (FINAL)

Source: [`data/kestrel-mock-data-ORIGINAL.xlsx`](data/kestrel-mock-data-ORIGINAL.xlsx), the workbook submitted with the brief. The file is kept exactly as written; nothing here changes it. All data is **mock data**: 35 sample keys standing in for the ~600 that Kestrel's security team found. Counts are "as of" 21 Dec 2026, the date in the Summary sheet.

The prototype loads the same 35 keys from `src/domain/tableA.ts`, generated from the sheet. Fields the app adds are listed at the end.

## Sheet "A - Existing keys" (35 rows, 22 columns)

| Column | Field | Type / allowed values | Meaning | Used for |
| --- | --- | --- | --- | --- |
| A | Key ID | `K-001` … `K-035` | Stable identifier | Joins everything |
| B | Tool | Slack 6, GitHub 6, Salesforce 4, Jira 4, Snowflake 4, AWS 3, Datadog 3, Zendesk 3, PagerDuty 2 | Tool the key belongs to | Routing to the tool admin |
| C | Key name | text | Name as it appears in the tool | Display |
| D | What it can do | text | Scopes in the tool's own words | Excessive-permission check |
| E | Access level | Read / Write / Admin | Coarse access level | "11 (31%) have admin rights" |
| F | Created by | person or "Unknown" | Creator | Ownership trace |
| G | Creator still at Kestrel? | Active / Left (month year) / Unknown | Employment status of the creator | "7 made by people who left, 7 by people nobody can name" |
| H | Team | text | Team the key serves | Display |
| I | Created | date | Creation date | Display |
| J | Last used | date | Last recorded use | Dormant rule (90 days), "unused over 6 months" |
| K | Why it exists | text, or starts with "Unknown" | Stated purpose | "14 have no known purpose" (COUNTIF "Unknown*") |
| L | Current owner | person or "Nobody" | Accountable person today | "14 (40%) have no owner" |
| M | What depends on it | text or empty | Systems that break if it is switched off | "10 have something important depending on them" |
| N | Flags | text | Analyst notes (duplicate, unused, over-privileged) | Duplicates: K-001/K-014, K-012/K-013 |
| O | Environment | prod / dev | Where it is used | Route (production write is at least Standard) |
| P | Risk | low / medium / high | Sheet rule (see "Rules"): admin or sensitive data = high | "13 High in the workbook's risk column" |
| Q | Status | active / orphaned / stale | Analyst status | Display |
| R | Business criticality | Normal / Critical | Business impact if it stops | Legacy wave 1, "renewal overdue" behaviour |
| S | Expiry date | "None" for all 35 | End date | "35 (100%) have no end date" |
| T | Proposed action | text | Recommended remediation | Legacy queue |
| U | Days since used | formula `=DATE(2026,12,21)-J` | Age of last use | Feeds V |
| V | Unused >6 months? | formula `=IF(U>182,"Yes","No")` | Dormancy flag used in the brief | "9 (26%) not used in over 6 months" |

## Sheet "B - New requests" (4 rows, 20 columns)

Req ID, Case, Requester, Team, Tool, Access asked for, Access level, Why, How long, Needed by, What the data shows, How the process should handle it, Environment, Risk, Route, Business impact, Existing alternatives, Required approvals, Final decision, Reason. One row per request R-1 to R-4 (Fatima, Nikhil, Lisa, Sana). These are the four journeys in the brief and in the prototype's Demo scenarios.

## Sheet "Summary"

Formulas over sheet A: keys in sample, purpose unknown, no current owner, creator left, creator unknown, unused over 6 months, high risk, admin-level access, admin and no owner, no end date, duplicate pairs (typed: 2), something important depends on it, important and no owner. Column D scales each share to ~600 keys with `ROUND(share*600,-1)`. **Scaled figures are sample-based estimates, not counts.**

## Sheet "Rules"

The workbook's own risk rule: high = admin rights or sensitive data (finance, HR, customer data); medium = can write or change data; low = read-only on non-sensitive data.

## Definitions used by the brief and the app

| Term | Definition |
| --- | --- |
| High by access | Admin rights, sensitive data, or org-wide scope (central rule). 15 of 35. The workbook's own column, without org-wide, gives 13. |
| High by current policy | High by access **or** no end date. All 35 legacy keys, only because none has an end date. Describes today's keys, not new requests. |
| Projected High request volume | 40 new keys a month × High-by-access share = about 15–17 a month. Illustrative; assumes new requests look like existing keys and always carry an end date. |
| Dormant | No recorded use for 90 days. |
| Working hours | Monday to Friday, 09:00–17:00 IST. No public-holiday calendar in the prototype. |

## Fields the prototype adds (not in the workbook)

| Field | Meaning |
| --- | --- |
| `state` | Lifecycle state: active, renewal_pending, renewal_overdue, dormant_owner_check, dormant_review, expired, revocation_pending/sent/failed, revoked_verified, containment |
| `backupId` | Backup owner. Empty for all 35 legacy keys (the workbook records none). |
| `endDate` | Granted end date. Every issued key has one; legacy keys have none. |
| `dormant` | Dormant case: flagged date, owner asked / due (14 days), owner answer, routed to, outcome |
| `admin`, `sensitive`, `orgWide`, `write` | Access attributes derived from columns D/E for the central risk rule |
| `capability` | What job the key does, used by the duplicate check |

No field holds a secret value. The prototype never generates, stores or displays one.
