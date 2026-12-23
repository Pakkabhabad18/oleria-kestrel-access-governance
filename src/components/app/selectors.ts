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
  const reviews = e.isSecurity(actorId) ? e.s.reviews.filter(r => r.status === 'open').length : 0;
  return pendingFor(e, actorId).length + keys + reviews;
}
