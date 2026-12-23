import { Inbox } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { PersonName, REQUEST_TYPE_LABEL, RiskBadge, ROLE_LABEL } from '@/components/app/domain';
import { dormantFor, pendingFor } from '@/components/app/selectors';
import { Button } from '@/components/ui/button';
import { Badge, Callout, Card, CardBody, CardHeader, Empty, PageHeader, Table } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { fmtDateTime, fmtDuration } from '@/lib/utils';
import * as D from '@/domain/seed';

export default function Approvals() {
  const e = useEngine(); const nav = useNavigate(); const me = e.s.actorId;
  const mine = pendingFor(e, me);
  const blockedOwn = e.s.requests.filter(r => r.requesterId === me && r.state === 'in_review');
  const transfers = e.s.keys.filter(k => k.pendingTransfer && ((k.pendingTransfer.to === me && !k.pendingTransfer.accepted) || (k.pendingTransfer.needsAdmin && !k.pendingTransfer.adminConfirmed && e.adminTools(me).includes(k.tool) && k.pendingTransfer.to !== me)));
  const exts = e.s.keys.filter(k => k.extensionRequest?.status === 'pending' && k.extensionRequest.approverId === me);
  const reviews = e.isSecurity(me) ? e.s.reviews.filter(r => r.status === 'open') : [];
  const stuck = e.isSecurity(me) ? e.s.requests.filter(r => r.state === 'in_review' && r.steps.some(st => st.status === 'pending' && st.escalatedToSecurityList)) : [];
  const dormant = dormantFor(e, me);
  const nothing = !mine.length && !transfers.length && !exts.length && !reviews.length && !stuck.length && !dormant.length;
  return (
    <>
      <PageHeader title="Approval inbox" description={`Decisions waiting for ${e.name(me)}. Everything here can also be answered from the Slack notification (simulated).`} />
      {e.s.sim.approvalServiceDown && <Callout tone="danger" className="mb-4" title="Approval service unavailable (simulated)">Decisions can't be saved right now. Nothing you click will be lost or half-saved.</Callout>}
      {blockedOwn.length > 0 && <Callout tone="neutral" className="mb-4" title="Your own requests are not here">You can't approve your own request. {blockedOwn.map(r => r.id).join(', ')} {blockedOwn.length > 1 ? 'are' : 'is'} with independent approvers.</Callout>}
      {nothing ? <Card><Empty icon={<Inbox />} title="Nothing waiting for you">Switch persona to see another approver's inbox. Tool admins: Neha (GitHub), Omar (Salesforce). Managers: Anjali, Elena, Carlos. Security: Aditi.</Empty></Card> : (
        <div className="space-y-5">
          {mine.length > 0 && (
            <Card>
              <CardHeader title="Access decisions" description="Approve, approve with less access, ask a question, or reject with a reason." />
              <Table>
                <thead><tr><th>Request</th><th>Requester</th><th>Tool and purpose</th><th>Risk</th><th>Your role</th><th>Waiting</th><th /></tr></thead>
                <tbody>{mine.map(r => {
                  const st = e.stepFor(r, me) ?? r.steps.find(x => x.assignee === me);
                  return (
                    <tr key={r.id} data-testid={`inbox-${r.id}`}>
                      <td><Link className="font-mono font-medium text-accent hover:underline" to={`/requests/${r.id}`}>{r.id}</Link><div className="text-[12px] text-muted">{REQUEST_TYPE_LABEL[r.type]}</div></td>
                      <td><PersonName id={r.requesterId} /></td>
                      <td className="max-w-[320px]"><div className="font-medium">{r.tool}</div><div className="line-clamp-2 text-[12.5px] text-ink-2">{r.purpose}</div></td>
                      <td><RiskBadge level={r.level} /></td>
                      <td>{r.emergency ? <Badge tone="red">On-call lead</Badge> : st ? <>{ROLE_LABEL[st.role]}<div className="text-[12px] text-muted">{st.question}</div></> : 'Tool admin'}</td>
                      <td className="whitespace-nowrap">{fmtDuration(e.s.now - new Date(st?.assignedAt ?? r.createdAt).getTime())}{st?.escalatedFrom && <div><Badge tone="amber">Escalated</Badge></div>}</td>
                      <td><Button size="sm" variant="primary" onClick={() => nav(`/requests/${r.id}`)} data-testid={`review-${r.id}`}>Review</Button></td>
                    </tr>
                  );
                })}</tbody>
              </Table>
            </Card>
          )}
          {dormant.length > 0 && (
            <Card data-testid="inbox-dormant">
              <CardHeader title="Dormant keys" description="Unused for over 90 days. Owners answer “Still needed?” within 14 days; then the tool admin decides. Nothing is switched off automatically." />
              <Table><thead><tr><th>Key</th><th>Tool</th><th>Last used</th><th>Waiting for</th><th /></tr></thead>
                <tbody>{dormant.map(k => (
                  <tr key={k.id}>
                    <td><Link className="font-mono text-accent" to={`/keys/${k.id}`}>{k.id}</Link><div className="text-[12px] text-muted">{k.name}</div></td><td>{k.tool}</td><td>{k.lastUsed ?? 'never'}</td>
                    <td>{k.state === 'dormant_owner_check' ? <>You (owner) · answer by {fmtDateTime(k.dormant?.ownerDueAt)}</> : e.adminTools(me).includes(k.tool) ? 'You (tool admin): keep or revoke' : 'Tool admin decides; you are the responsible manager'}</td>
                    <td><Button size="sm" onClick={() => nav(`/keys/${k.id}`)} data-testid={`dormant-open-${k.id}`}>Open</Button></td>
                  </tr>))}</tbody>
              </Table>
            </Card>
          )}
          {transfers.length > 0 && <Card><CardHeader title="Ownership transfers" /><CardBody className="space-y-2 text-[13px]">{transfers.map(k => <div key={k.id} className="flex items-center justify-between gap-2"><span><Link className="font-mono text-accent" to={`/keys/${k.id}`}>{k.id}</Link> · {k.name} → {e.name(k.pendingTransfer!.to)}</span><Button size="sm" onClick={() => nav(`/keys/${k.id}`)}>Open</Button></div>)}</CardBody></Card>}
          {exts.length > 0 && <Card><CardHeader title="Emergency key extensions" /><CardBody className="space-y-2 text-[13px]">{exts.map(k => <div key={k.id} className="flex items-center justify-between gap-2"><span><Link className="font-mono text-accent" to={`/keys/${k.id}`}>{k.id}</Link> · {k.extensionRequest!.reason}</span><Button size="sm" onClick={() => nav(`/keys/${k.id}`)}>Open</Button></div>)}</CardBody></Card>}
          {reviews.length > 0 && (
            <Card>
              <CardHeader title="Independent reviews" description="Security completes these, independent of the requester, approver or containment authorizer." />
              <Table><thead><tr><th>Review</th><th>Kind</th><th>For</th><th>Due</th><th /></tr></thead>
                <tbody>{reviews.map(rv => <tr key={rv.id}><td className="font-mono">{rv.id}</td><td>{rv.kind}</td><td>{rv.reqId ? <Link className="font-mono text-accent" to={`/requests/${rv.reqId}`}>{rv.reqId}</Link> : <Link className="font-mono text-accent" to={`/incidents/${rv.incidentId}`}>{rv.incidentId}</Link>} · {rv.keyId}</td><td>{fmtDateTime(rv.due)}</td><td><Button size="sm" onClick={() => nav(rv.reqId ? `/requests/${rv.reqId}` : `/incidents/${rv.incidentId}`)} data-testid={`open-review-${rv.id}`}>Open</Button></td></tr>)}</tbody>
              </Table>
            </Card>
          )}
          {stuck.length > 0 && <Card><CardHeader title="Stuck requests (over one working day)" description={`Security's list. Members: ${D.SECURITY_TEAM.map(id => e.name(id)).join(', ')}.`} /><CardBody className="space-y-2 text-[13px]">{stuck.map(r => <div key={r.id}><Link className="font-mono text-accent" to={`/requests/${r.id}`}>{r.id}</Link> · {r.tool} · waiting on {r.steps.filter(x => x.status === 'pending').map(x => e.name(x.assignee)).join(', ')}</div>)}</CardBody></Card>}
        </div>
      )}
    </>
  );
}
