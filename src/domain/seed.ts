// Seeded, deterministic fixtures. Existing keys come from Table A of the workbook (tableA.ts).
// People, tool admins, bundles and incidents are prototype fixtures, labelled as such in the app.
import type { Bundle, Person, ProductionIncident, Tool } from './types';

/** Simulated "now": one week after launch. */
export const DEMO_START = '2027-01-04T10:00:00+05:30';
export const LAUNCH_DATE = '2026-12-28';

export const PEOPLE: readonly Person[] = [
  { id: 'sam', name: 'Sam Patel', title: 'CTO', team: 'Leadership', managerId: null, status: 'active' },
  { id: 'fatima', name: 'Fatima Khan', title: 'CS Operations Analyst', team: 'Customer Success', managerId: 'elena', status: 'active' },
  { id: 'elena', name: 'Elena Petrova', title: 'Head of Customer Success', team: 'Customer Success', managerId: 'sam', status: 'active' },
  { id: 'nikhil', name: 'Nikhil Rao', title: 'ML Engineer', team: 'ML', managerId: 'anjali', status: 'active' },
  { id: 'anjali', name: 'Anjali Menon', title: 'ML Lead', team: 'ML', managerId: 'sam', status: 'active' },
  { id: 'lisa', name: 'Lisa Wong', title: 'Marketing Ops Manager', team: 'Marketing Ops', managerId: 'carlos', status: 'active' },
  { id: 'carlos', name: 'Carlos Reyes', title: 'Marketing Director', team: 'Marketing', managerId: 'sam', status: 'active' },
  { id: 'sana', name: 'Sana Qureshi', title: 'Site Reliability Engineer', team: 'SRE', managerId: 'rahul', status: 'active' },
  { id: 'rahul', name: 'Rahul Verma', title: 'SRE Lead, primary on-call lead', team: 'SRE', managerId: 'sam', status: 'active' },
  { id: 'neha', name: 'Neha Kapoor', title: 'Platform Engineer, secondary on-call lead', team: 'Platform Eng', managerId: 'sam', status: 'active' },
  { id: 'marcus', name: 'Marcus Lee', title: 'Platform Engineer', team: 'Platform Eng', managerId: 'sam', status: 'active' },
  { id: 'priya', name: 'Priya Nair', title: 'Platform Engineer', team: 'Platform Eng', managerId: 'sam', status: 'active' },
  { id: 'omar', name: 'Omar Haddad', title: 'Salesforce Admin', team: 'Sales Systems', managerId: 'sam', status: 'active' },
  { id: 'jin', name: 'Jin Park', title: 'Salesforce Admin', team: 'Sales Systems', managerId: 'sam', status: 'active' },
  { id: 'aditi', name: 'Aditi Joshi', title: 'Security Engineer', team: 'Security', managerId: 'mia', status: 'active' },
  { id: 'ben', name: 'Ben Okafor', title: 'Security Engineer', team: 'Security', managerId: 'mia', status: 'active' },
  { id: 'mia', name: 'Mia Chen', title: 'Security Lead, incident commander', team: 'Security', managerId: 'sam', status: 'active' },
  { id: 'ravi', name: 'Ravi Desai', title: 'IT Operations, runs the key registry', team: 'IT', managerId: 'sam', status: 'active' },
  { id: 'kabir', name: 'Kabir Shah', title: 'Data Engineer, Snowflake admin', team: 'Data', managerId: 'sam', status: 'active' },
  { id: 'rohan', name: 'Rohan Mehta', title: 'Sales Analyst', team: 'Sales Analytics', managerId: 'sam', status: 'active' },
  { id: 'meera', name: 'Meera Iyer', title: 'Support Ops Lead', team: 'Support Ops', managerId: 'sam', status: 'active' },
  { id: 'ananya', name: 'Ananya Rao', title: 'Program Manager', team: 'PMO', managerId: 'sam', status: 'active' },
  { id: 'ishaan', name: 'Ishaan Gupta', title: 'Developer Advocate', team: 'DevRel', managerId: 'sam', status: 'active' },
  { id: 'karan', name: 'Karan Malhotra', title: 'QA Engineer', team: 'QA', managerId: 'sam', status: 'active' },
  { id: 'arjun', name: 'Arjun Desai', title: 'Platform Engineer', team: 'Platform Eng', managerId: 'sam', status: 'left' },
  { id: 'tom', name: 'Tom Baker', title: 'Support Engineer', team: 'Support Ops', managerId: 'meera', status: 'left' },
  { id: 'dev', name: 'Dev Patel', title: 'Marketing Engineer', team: 'Marketing Ops', managerId: 'carlos', status: 'left' },
  { id: 'vikram', name: 'Vikram Singh', title: 'Backend Engineer', team: 'Backend', managerId: 'sam', status: 'left' },
  { id: 'grace', name: 'Grace Lee', title: 'Finance Analyst', team: 'Finance', managerId: 'sam', status: 'left' },
  { id: 'olivia', name: 'Olivia Brown', title: 'People Ops', team: 'People Ops', managerId: 'sam', status: 'left' },
];

/** First admin is primary; the second is the backup approver. */
export const TOOLS: readonly Tool[] = [
  { id: 'Salesforce', admins: ['omar', 'jin'] },
  { id: 'GitHub', admins: ['neha', 'marcus'] },
  { id: 'PagerDuty', admins: ['rahul', 'neha'] },
  { id: 'Slack', admins: ['ravi'] },
  { id: 'Snowflake', admins: ['kabir'] },
  { id: 'Datadog', admins: ['rahul', 'sana'] },
  { id: 'Jira', admins: ['ananya'] },
  { id: 'Zendesk', admins: ['meera'] },
  { id: 'AWS', admins: ['sana', 'neha'] },
];

export const SECURITY_TEAM: readonly string[] = ['aditi', 'ben', 'mia'];
export const ON_CALL = { primary: 'rahul', secondary: 'neha' } as const;
/** May authorize emergency containment of a compromised key, alongside security. */
export const INCIDENT_COMMANDERS: readonly string[] = ['mia', 'rahul'];

/** Access attributes only. Risk is never stored on a bundle; policy.ts computes it. */
export const BUNDLES: readonly Bundle[] = [
  { id: 'sf-read-sales', tool: 'Salesforce', name: 'Read accounts and opportunities', job: 'Feed a dashboard or report', scopes: 'Read: Account, Opportunity', write: false, admin: false, sensitive: false, orgWide: false, preapproved: true, capability: 'salesforce.accounts.read' },
  { id: 'sf-write-leads', tool: 'Salesforce', name: 'Create and update leads', job: 'Sync leads from another system', scopes: 'Create/Edit: Lead', write: true, admin: false, sensitive: false, orgWide: false, preapproved: false, capability: 'salesforce.leads.write', purposeTags: ['hubspot-sync', 'webinar-import'] },
  { id: 'sf-admin', tool: 'Salesforce', name: 'Modify all data (org admin)', job: 'Administer the Salesforce org', scopes: 'Modify All Data, org-wide', write: true, admin: true, sensitive: true, orgWide: true, preapproved: false, capability: 'salesforce.all.admin', narrower: ['sf-read-all', 'sf-read-sales', 'sf-write-leads'] },
  { id: 'sf-read-all', tool: 'Salesforce', name: 'Read all objects (includes customer data)', job: 'Org-wide reporting or data export', scopes: 'Read: all standard objects incl. Contact, Case', write: false, admin: false, sensitive: true, orgWide: false, preapproved: false, capability: 'salesforce.all.read' },
  { id: 'gh-read-repos', tool: 'GitHub', name: 'Read named repositories', job: 'Clone code for a build or analysis', scopes: 'contents:read on named repos', write: false, admin: false, sensitive: false, orgWide: false, preapproved: true, capability: 'github.repo.read' },
  { id: 'gh-ml-pipeline', tool: 'GitHub', name: 'Read 3 ML repos, push to ml-weights', job: 'Train models and publish weights', scopes: 'contents:read on ml-core, ml-data, ml-eval; contents:write on ml-weights', write: true, admin: false, sensitive: false, orgWide: false, preapproved: false, capability: 'github.ml' },
  { id: 'gh-org-admin', tool: 'GitHub', name: 'Organization administrator (all repositories)', job: 'Administer the GitHub organization', scopes: 'admin:org, repo (all 140 repos), workflow', write: true, admin: true, sensitive: false, orgWide: true, preapproved: false, capability: 'github.repo.admin', catalogLabel: 'Routine', narrower: ['gh-ml-pipeline', 'gh-read-repos'] },
  { id: 'pd-read', tool: 'PagerDuty', name: 'Read schedules', job: 'Show on-call on a dashboard', scopes: 'Read-only: schedules', write: false, admin: false, sensitive: false, orgWide: false, preapproved: true, capability: 'pagerduty.read' },
  { id: 'pd-schedules', tool: 'PagerDuty', name: 'Manage schedules and incidents', job: 'Sync on-call schedules, page responders', scopes: 'Write: schedules, incidents', write: true, admin: false, sensitive: false, orgWide: false, preapproved: false, capability: 'pagerduty.schedules', emergencyEligible: true },
  { id: 'slack-post', tool: 'Slack', name: 'Post to one named channel', job: 'Send alerts or notifications', scopes: 'chat:write in one channel', write: true, admin: false, sensitive: false, orgWide: false, preapproved: false, capability: 'slack.post' },
  { id: 'sn-analytics-read', tool: 'Snowflake', name: 'Read ANALYTICS schema', job: 'Power BI dashboards', scopes: 'SELECT on ANALYTICS', write: false, admin: false, sensitive: false, orgWide: false, preapproved: true, capability: 'snowflake.analytics.read' },
  { id: 'sn-finance-read', tool: 'Snowflake', name: 'Read FINANCE schema', job: 'Finance reporting', scopes: 'SELECT on FINANCE', write: false, admin: false, sensitive: true, orgWide: false, preapproved: false, capability: 'snowflake.finance.read' },
  { id: 'dd-metrics', tool: 'Datadog', name: 'Submit metrics', job: 'Send CI or app metrics', scopes: 'metrics:write', write: true, admin: false, sensitive: false, orgWide: false, preapproved: false, capability: 'datadog.metrics.write' },
];

/** Simulated incident tool. Emergency access must reference an open incident here. */
export const PRODUCTION_INCIDENTS: readonly ProductionIncident[] = [
  { id: 'INC-4471', title: 'On-call sync failing: pages not reaching responders', severity: 'SEV-1', status: 'open', tool: 'PagerDuty', opened: '2027-01-04T09:40:00+05:30' },
  { id: 'INC-4402', title: 'Checkout latency spike', severity: 'SEV-2', status: 'resolved', tool: 'Datadog', opened: '2026-12-28T14:00:00+05:30' },
];

/** Prototype-only adjustments so lifecycle states can be shown. Each is labelled in the UI. */
export const KEY_OVERLAY: Record<string, { endDate?: string; backupId?: string; note: string }> = {
  'K-031': { endDate: '2027-01-05', backupId: 'sana', note: 'Re-registered at launch with a 90-day-style end date (simulated) so renewal can be shown.' },
  'K-017': { backupId: 'rahul', endDate: '2027-03-31', note: 'Re-registered at launch with an owner, backup and end date (simulated).' },
};

export const PURPOSE_TAGS: Record<string, string> = {
  'hubspot-sync': 'Sync leads from HubSpot',
  'webinar-import': 'Import webinar sign-ups',
};

/** Patterns that look like real credentials. Used only to block pasting secrets into text fields. */
export const SECRET_PATTERN = /(sk_(live|test)_[A-Za-z0-9]{6,}|ghp_[A-Za-z0-9]{10,}|xox[abp]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{12,}|-----BEGIN)/;
