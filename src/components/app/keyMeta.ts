import * as P from '@/domain/policy';
import type { ApiKey, Level } from '@/domain/types';

/** Risk under central policy today (a missing end date alone makes a key High). */
export const policyRisk = (k: ApiKey) => P.classifyKey(k);
/** High by what the key can reach (admin, sensitive data or org-wide), ignoring the end-date rule. */
export const highByAccess = (k: ApiKey) => k.admin || k.sensitive || k.orgWide;
export const accessLevel = (k: ApiKey): Level => highByAccess(k) ? 'high' : P.classify({ bundle: k, endDate: '2099-01-01' }).level;
export const expiryOf = (k: ApiKey) => k.emergency ? k.expiresAt : k.endDate;
export const needsAttention = (k: ApiKey) => k.ownershipUnresolved || !k.backupId || ['renewal_overdue', 'expired', 'revocation_failed', 'containment', 'revocation_sent', 'revocation_pending', 'dormant_owner_check', 'dormant_review'].includes(k.state) || k.compromised;
