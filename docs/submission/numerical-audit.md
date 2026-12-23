# Numerical audit (FINAL, brief v5)

Every number in [`brief/kestrel-brief-v5-FINAL.pdf`](brief/kestrel-brief-v5-FINAL.pdf), recomputed from Table A of [`data/kestrel-mock-data-ORIGINAL.xlsx`](data/kestrel-mock-data-ORIGINAL.xlsx) (35 keys, as of 21 Dec 2026). The same figures are asserted by unit tests in `src/domain/policy.test.ts` ("workbook facts used in the UI and brief"), so a change to the data breaks the build.

| # | Brief statement | Recomputation | Result |
| --- | --- | --- | --- |
| 1 | 14 (40%) have no owner | Current owner = "Nobody": 14; 14/35 = 40.0% | ✔ |
| 2 | 14 (40%) have no known purpose | Why it exists starts with "Unknown": 14 | ✔ |
| 3 | 7 (20%) made by people who have left | Creator status starts "Left": 7; 7/35 = 20.0% | ✔ |
| 4 | 7 more by people nobody can name | Creator status "Unknown": 7 | ✔ |
| 5 | 35 (100%) have no end date | Expiry date "None": 35 | ✔ |
| 6 | 9 (26%) not used in over 6 months | Days since 21 Dec 2026 > 182: K-005, 008, 009, 016, 018, 020, 024, 026, 028 = 9; 25.7% | ✔ (rounded) |
| 7 | 11 (31%) admin rights, 7 of those no owner | Access level Admin: 11 (31.4%); Admin and "Nobody": K-003, 005, 011, 016, 018, 024, 030 = 7 | ✔ |
| 8 | Two pairs of keys do the same job | Flags: K-014 duplicates K-001; K-013 duplicates K-012 | ✔ |
| 9 | 10 have something depending on them, 3 with no owner | Non-empty "What depends on it": 10; with no owner: K-003, K-011, K-022 | ✔ |
| 10 | Roughly 240 unowned keys at 600 | 14/35 × 600 = 240. **Sample-based estimate**, labelled as such in v5 | ✔ (estimate) |
| 11 | A leaked key took 3 days to trace | From the assignment PDF (observed incident). Not derived from the sample; v5 keeps it separate from #10 | Source: PDF |
| 12 | About 40 new keys a month; 2-minute workaround; 5 days via IT | Assignment PDF | Source: PDF |
| 13 | 13–15 of 35 sampled keys are High by access | Workbook risk column "high": 13. Central rule adds org-wide K-009, K-014: 15 | ✔ |
| 14 | All 35 High by current policy | No key has an end date; "no end date" alone is High | ✔ |
| 15 | About 15–17 High requests a month | 40 × 13/35 = 14.9 ≈ 15; 40 × 15/35 = 17.1 ≈ 17. **Illustrative** (assumes new requests resemble existing keys) | ✔ (estimate) |
| 16 | Ownership baseline (a) 21/35 = 60% | 35 − 14 = 21; 60.0% | ✔ |
| 17 | Backup baseline (b) 0/35 = 0% | The workbook has no backup column; no key records a backup | ✔ |
| 18 | Wave 1: 3 critical keys with no owner (K-003, K-011, K-022) | Criticality Critical and owner "Nobody" | ✔ |
| 19 | Wave 2: 5 more admin keys with no owner | 7 admin unowned − K-003, K-011 (wave 1) = 5 (K-005, 016, 018, 024, 030) | ✔ |
| 20 | Wave 3: 3 more dormant keys with no owner | Unowned and unused > 6 months, not in waves 1–2: K-009, K-020, K-028 | ✔ |
| 21 | End dates 90 / 90 / 30 days / 24 hours; dormant 90 days; owner answer 14 days; escalation 4 working hours and 1 working day; break-glass after 15 min; 5-day renewal grace | Policy constants in `src/domain/policy.ts` (`POLICY`), shown on the Governance screen | ✔ consistent |
| 22 | Targets (under 2 min, under 4 working hours, under 15 min, under 10% bypass) | Illustrative targets, marked as such in the brief | n/a |

**Changes from v4.** #10 is now worded as an estimate and separated from #11. #13–15 now distinguish High by access, High by current policy, and projected volume. No number changed.

**Not verifiable from the data:** #11 and #12 come from the assignment text; targets in #22 are design choices.
