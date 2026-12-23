import type { Engine } from '@/domain/engine';
import type { AccessRequest } from '@/domain/types';

export function pendingFor(e: Engine, actorId: string): AccessRequest[] {
  return e.s.requests.filter(r =>
    ((r.state === 'in_review') && !!e.stepFor(r, actorId)) ||
    (r.state === 'takeover_pending' && r.steps[0]?.assignee === actorId && r.steps[0].status === 'pending') ||
    (['emergency_pending', 'break_glass_available'].includes(r.state) && r.oncallId === actorId));
}
export function pendingCountFor(e: Engine, actorId: string): number {
  const keys = e.s.keys.filter(k => (k.pendingTransfer && ((k.pendingTransfer.to === actorId && !k.pendingTransfer.accepted) || (k.pendingTransfer.needsAdmin && !k.pendingTransfer.adminConfirmed && e.adminTools(actorId).includes(k.tool) && k.pendingTransfer.to !== actorId)))
    || (k.extensionRequest?.status === 'pending' && k.extensionRequest.approverId === actorId)).length;
  const dormant = dormantFor(e, actorId).length;
  const reviews = e.isSecurity(actorId) ? e.s.reviews.filter(r => r.status === 'open').length : 0;
  return pendingFor(e, actorId).length + keys + reviews + dormant;
}

/** Dormant keys waiting on this person: as owner ("Still needed?") or as the tool admin / responsible manager. */
export function dormantFor(e: Engine, actorId: string) {
  return e.s.keys.filter(k => (k.state === 'dormant_owner_check' && k.ownerId === actorId)
    || (k.state === 'dormant_review' && (e.adminTools(actorId).includes(k.tool) || !!k.dormant?.routedTo.includes(actorId))));
}
