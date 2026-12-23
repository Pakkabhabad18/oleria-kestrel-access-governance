import { Link, useNavigate } from 'react-router-dom';
import { REQUEST_TYPE_LABEL, RequestStateBadge, RiskBadge } from '@/components/app/domain';
import { Button } from '@/components/ui/button';
import { Card, Empty, PageHeader, Table } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { fmtDateTime } from '@/lib/utils';

export default function Requests() {
  const e = useEngine(); const nav = useNavigate(); const me = e.s.actorId;
  const rows = e.visibleRequests(me).slice().reverse();
  return (
    <>
      <PageHeader title="Requests" description={`Requests ${e.name(me)} made, owns, decides, manages or administers.`} actions={<Button variant="primary" onClick={() => nav('/requests/new')}>Request access</Button>} />
      <Card>
        {rows.length === 0 ? <Empty title="No requests yet">Start one from Request access, or load a demo scenario.</Empty> : (
          <Table>
            <thead><tr><th>Request</th><th>Type</th><th>Tool</th><th>Requester</th><th>Risk</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>{rows.map(r => (
              <tr key={r.id} className="cursor-pointer hover:bg-canvas/70" onClick={() => nav(`/requests/${r.id}`)}>
                <td><Link className="font-mono font-medium text-accent hover:underline" to={`/requests/${r.id}`} onClick={ev => ev.stopPropagation()}>{r.id}</Link>{r.requesterId === me && <span className="ml-1.5 text-[11.5px] text-muted">yours</span>}</td>
                <td>{REQUEST_TYPE_LABEL[r.type]}</td><td>{r.tool}</td><td>{e.name(r.requesterId)}</td><td><RiskBadge level={r.level} /></td><td><RequestStateBadge state={r.state} /></td><td className="whitespace-nowrap">{fmtDateTime(r.createdAt)}</td>
              </tr>))}</tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
