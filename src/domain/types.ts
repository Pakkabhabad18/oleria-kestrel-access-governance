// Domain types. Everything here is plain, JSON-serialisable data so state can be saved and restored.
export type Level = 'low' | 'standard' | 'high' | 'emergency';
export type Role = 'manager' | 'tool_admin' | 'security';

export interface WorkbookKey {
  id: string; tool: string; name: string; permissions: string; level: string;
  createdBy: string; creatorStatus: string; team: string; created: string; lastUsed: string | null;
  purpose: string; ownerName: string | null; dependsOn: string; flags: string; env: string;
  sheetRisk: string; sheetStatus: string; criticality: string; proposedAction: string;
  sensitive: boolean; orgWide: boolean; admin: boolean; write: boolean;
  capability: string | null; purposeTag: string | null; last4: string;
}

export interface Person { id: string; name: string; title: string; team: string; managerId: string | null; status: 'active' | 'left' }
export interface Tool { id: string; admins: string[] }

export interface Bundle {
  id: string; tool: string; name: string; job: string; scopes: string;
  write: boolean; admin: boolean; sensitive: boolean; orgWide: boolean; preapproved: boolean;
  capability: string; purposeTags?: string[]; narrower?: string[]; emergencyEligible?: boolean;
  /** Free text a bundle admin typed. Shown, never used by policy. */
  catalogLabel?: string;
}

export interface Reason { code: string; text: string }
export interface Classification { level: Level; reasons: Reason[]; ignoredLabel: string | null }
export interface Grant { bundleId: string; endDate: string | null }

export type StepStatus = 'pending' | 'approved' | 'declined' | 'not_required';
export interface Step {
  role: Role; assignee: string | null; note: string; question: string; stage: number; status: StepStatus;
  decidedBy: string | null; decidedAt: string | null; comment: string; assignedAt: string;
  escalatedFrom?: string; escalatedToSecurityList?: boolean;
}

export type RequestState =
  | 'in_review' | 'needs_info' | 'approved' | 'issuing' | 'issuance_failed' | 'issued' | 'rejected'
  | 'emergency_pending' | 'break_glass_available' | 'takeover_pending' | 'takeover_done';
export type RequestType = 'new' | 'takeover' | 'renewal' | 'emergency';
export type Criticality = 'Normal' | 'Critical';

export interface AccessRequest {
  id: string; clientId: string; type: RequestType; requesterId: string; ownerId: string; backupId: string | null;
  tool: string; env: string; purpose: string; purposeTag: string | null; criticality: Criticality;
  original: Grant | null; originalRisk: Classification | null; grant: Grant | null; risk: Classification;
  level: Level; createdAt: string; state: RequestState; steps: Step[];
  duplicateOverride: { keyId: string; reason: string } | null; keyId: string | null; emergency: boolean;
  issuanceAttempts: number; replacesKeyId: string | null;
  question?: { by: string; text: string; at: string }; answer?: { text: string; at: string };
  incidentId?: string; severity?: string; oncallId?: string | null; oncallNote?: string;
  breakGlass?: boolean; approvedBy?: string; followUpId?: string;
}

export type KeyState =
  | 'active' | 'renewal_pending' | 'renewal_overdue' | 'expired' | 'dormant_owner_check' | 'dormant_review'
  | 'revocation_pending' | 'containment' | 'revocation_sent' | 'revocation_failed' | 'revoked_verified';

export interface Revocation { kind: 'planned' | 'expiry' | 'emergency containment' | 'dormant'; by: string; at: string; note?: string; attempts: number }

export interface ApiKey {
  id: string; tool: string; name: string; permissions: string; level: string; createdBy: string; creatorStatus: string;
  team: string; created: string; lastUsed: string | null; purpose: string; dependsOn: string; flags: string; env: string;
  sheetRisk: string; criticality: string; proposedAction: string; sensitive: boolean; orgWide: boolean; admin: boolean; write: boolean;
  capability: string | null; purposeTag: string | null; last4: string;
  ownerId: string | null; backupId: string | null; endDate: string | null; expiresAt: string | null;
  legacy: boolean; state: KeyState; emergency: boolean; seededNote: string | null;
  pendingTransfer: { from: string | null; to: string; by: string; at: string; needsAdmin: boolean; accepted?: boolean; adminConfirmed?: boolean } | null;
  ownershipUnresolved: boolean; provisionalOwnerId: string | null; compromised: boolean; incidentId?: string;
  issuedFromRequest: string | null; bundleId?: string; revocation?: Revocation; revokedAt?: string;
  extensionRequest?: { by: string; reason: string; at: string; status: 'pending' | 'approved' | 'declined'; approverId: string | null };
  graceNoted?: boolean; graceEscalated?: boolean; reminderSent?: boolean; dormantSince?: string; dormant?: DormantCase;
}

/** One dormant-key case: owner asked "Still needed?", then (if needed) the tool admin decides. */
export interface DormantCase {
  flaggedAt: string; lastUsed: string | null;
  stage: 'owner_check' | 'admin_review' | 'closed';
  ownerId: string | null; ownerAskedAt?: string; ownerDueAt?: string;
  ownerAnswer?: 'still_needed' | 'not_needed' | 'no_response' | 'no_valid_owner';
  ownerNote?: string; answeredAt?: string;
  routedTo: string[];
  outcome?: 'kept_by_owner' | 'kept_by_admin' | 'revocation';
}

export interface Impact { name: string; status: 'impact unknown' | 'impacted' | 'replacement requested' | 'restored' }
export interface SecurityIncident {
  id: string; reference: string; keyId: string; source: string; severity: string; reportedBy: string; at: string;
  status: 'open' | 'closed'; decision: { by: string; at: string; rationale: string; dependencyNote: string; dependencies: string[] } | null;
  revocationStatus: 'not started' | 'authorized' | 'sent' | 'verified' | 'failed';
  impacts: Impact[]; reviewId: string | null;
}

export interface Finding {
  id: string; queue: 'bypass' | 'legacy'; wave: number | null; keyId: string;
  foundKey?: { tool: string; name: string; created: string; createdBy: string; permissions: string };
  finding: string; accountableId: string; action: string; status: 'open' | 'resolved'; due: string | null; stale?: boolean;
}

export interface Notification { id: string; at: string; to: string[]; ref: string; subject: string; channel: string; status: 'sent' | 'failed'; attempts: number }

export interface Review {
  id: string; kind: 'break-glass' | 'emergency access' | 'post-incident'; reqId?: string; keyId: string; incidentId?: string;
  due: string; status: 'open' | 'done'; reviewerRule: string; notes: string; by?: string; at?: string; outcome?: string;
}

export interface AuditEntry { seq: number; at: string; actorId: string; type: string; ref: string; summary: string; data: unknown }

export interface SimSettings {
  network: 'ok' | 'lost' | 'timeout'; slackDown: boolean; notifyFail: boolean; toolDown: Record<string, boolean>;
  approvalServiceDown: boolean; staleInventory: boolean; revocationFail: boolean;
}

export interface ProductionIncident { id: string; title: string; severity: string; status: 'open' | 'resolved'; tool: string; opened: string }

export interface State {
  version: number; now: number; actorId: string; people: Person[]; requests: AccessRequest[]; keys: ApiKey[];
  incidents: SecurityIncident[]; findings: Finding[]; notifications: Notification[]; audit: AuditEntry[]; reviews: Review[];
  bundleLabels: Record<string, string>; sim: SimSettings;
  seq: { req: number; key: number; inc: number; ntf: number; audit: number; find: number; rev: number };
  clientIds: Record<string, string>; lastSweep: string;
}
