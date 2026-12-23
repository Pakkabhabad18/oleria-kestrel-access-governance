import { ArrowDown, ArrowUp, ArrowUpDown, Search } from 'lucide-react';
import * as React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import type { ApiKey, KeyState } from '@/domain/types';
import { KEY_STATE, KeyStateBadge, PersonName, RiskBadge } from '@/components/app/domain';
import { accessLevel, expiryOf, highByAccess, policyRisk } from '@/components/app/keyMeta';
import { Badge, Card, Empty, Input, PageHeader, Select, Table } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { useEngine } from '@/state/store';
import { cn, daysBetween, fmtDate } from '@/lib/utils';

type SortKey = 'id' | 'tool' | 'owner' | 'risk' | 'state' | 'expiry' | 'lastUsed';
const RISK_ORDER = { high: 0, emergency: 1, standard: 2, low: 3 } as const;

export default function Inventory() {
  const e = useEngine(); const nav = useNavigate(); const [sp, setSp] = useSearchParams();
  const q = sp.get('q') ?? '', tool = sp.get('tool') ?? '', owner = sp.get('owner') ?? '', risk = sp.get('risk') ?? '', state = sp.get('state') ?? '', expiry = sp.get('expiry') ?? '';
  const scopeAll = e.isSecurity(e.s.actorId) || e.s.actorId === 'ravi';
  const [sort, setSort] = React.useState<{ k: SortKey; dir: 1 | -1 }>({ k: 'risk', dir: 1 });
  const set = (k: string, v: string) => { const n = new URLSearchParams(sp); if (v) n.set(k, v); else n.delete(k); setSp(n, { replace: true }); };
  const base = e.visibleKeys(e.s.actorId);
  const tools = [...new Set(e.s.keys.map(k => k.tool))].sort();
  const owners = [...new Set(base.map(k => k.ownerId).filter((x): x is string => !!x))].sort((a, b) => e.name(a).localeCompare(e.name(b)));
  const rows = base.filter(k => {
    if (q && !`${k.id} ${k.name} ${k.tool} ${k.purpose} ${k.team} ${k.dependsOn} ${e.name(k.ownerId)}`.toLowerCase().includes(q.toLowerCase())) return false;
    if (tool && k.tool !== tool) return false;
    if (owner === 'none' && k.ownerId) return false; if (owner === 'nobackup' && k.backupId) return false; if (owner && !['none', 'nobackup'].includes(owner) && k.ownerId !== owner) return false;
    if (risk === 'high-access' && !highByAccess(k)) return false; if (risk && risk !== 'high-access' && accessLevel(k) !== risk) return false;
    if (state && k.state !== state) return false;
    if (expiry === 'none' && expiryOf(k)) return false; if (expiry === 'set' && !expiryOf(k)) return false;
    return true;
  });
  const val = (k: ApiKey): string | number => ({ id: k.id, tool: k.tool, owner: k.ownerId ? e.name(k.ownerId) : '~', risk: RISK_ORDER[accessLevel(k)] * 10 + (k.criticality === 'Critical' ? 0 : 1), state: KEY_STATE[k.state].label, expiry: expiryOf(k) ?? '9999', lastUsed: k.lastUsed ?? '0000' }[sort.k]);
  rows.sort((a, b) => { const x = val(a), y = val(b); return (x < y ? -1 : x > y ? 1 : a.id.localeCompare(b.id)) * sort.dir; });
  const Th = ({ k, children, className }: { k: SortKey; children: React.ReactNode; className?: string }) => (
    <th className={className} aria-sort={sort.k === k ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}>
      <button className="inline-flex items-center gap-1 hover:text-ink" onClick={() => setSort(s => ({ k, dir: s.k === k ? (s.dir === 1 ? -1 : 1) : 1 }))} data-testid={`sort-${k}`}>{children}{sort.k === k ? (sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />) : <ArrowUpDown className="size-3 opacity-40" />}</button>
    </th>
  );
  const anyFilter = q || tool || owner || risk || state || expiry;
  return (
    <>
      <PageHeader title="API key inventory" description={scopeAll ? 'Every key in the registry. Secret values are never stored or shown; only the last 4 characters identify a key.' : `Keys you own, back up, administer or manage (${e.name(e.s.actorId)}). Security and IT see the whole registry.`}
        actions={<Button variant="primary" onClick={() => nav('/requests/new')}>Request access</Button>} />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-line p-3">
          <div className="relative min-w-[220px] flex-1"><Search className="pointer-events-none absolute left-2.5 top-2.5 size-4 text-slate-400" /><Input aria-label="Search keys" placeholder="Search ID, name, purpose, dependency, owner" className="pl-8" value={q} onChange={ev => set('q', ev.target.value)} data-testid="inv-search" /></div>
          <Select aria-label="Tool" className="w-auto" value={tool} onChange={ev => set('tool', ev.target.value)} data-testid="f-tool"><option value="">All tools</option>{tools.map(t => <option key={t}>{t}</option>)}</Select>
          <Select aria-label="Owner" className="w-auto" value={owner} onChange={ev => set('owner', ev.target.value)} data-testid="f-owner"><option value="">Any owner</option><option value="none">No owner</option><option value="nobackup">No backup</option>{owners.map(o => <option key={o} value={o}>{e.name(o)}</option>)}</Select>
          <Select aria-label="Risk" className="w-auto" value={risk} onChange={ev => set('risk', ev.target.value)} data-testid="f-risk"><option value="">Any access risk</option><option value="high-access">High (by access)</option><option value="standard">Standard</option><option value="low">Low</option></Select>
          <Select aria-label="Lifecycle state" className="w-auto" value={state} onChange={ev => set('state', ev.target.value)} data-testid="f-state"><option value="">Any lifecycle state</option>{(Object.keys(KEY_STATE) as KeyState[]).map(s => <option key={s} value={s}>{KEY_STATE[s].label}</option>)}</Select>
          <Select aria-label="Expiry" className="w-auto" value={expiry} onChange={ev => set('expiry', ev.target.value)}><option value="">Any expiry</option><option value="none">No end date</option><option value="set">Has end date</option></Select>
          {anyFilter && <Button variant="ghost" size="sm" onClick={() => setSp(new URLSearchParams(), { replace: true })}>Clear</Button>}
        </div>
        <div className="px-3 py-2 text-[12.5px] text-muted" aria-live="polite" data-testid="inv-count">{rows.length} of {base.length} keys</div>
        {rows.length === 0 ? <Empty title="No keys match these filters">Try clearing a filter, or switch to a security persona to see the whole registry.</Empty> : (
          <Table>
            <thead><tr><Th k="id">Key</Th><Th k="tool">Tool</Th><Th k="owner">Owner / backup</Th><Th k="risk">Access risk</Th><Th k="state">Lifecycle</Th><Th k="expiry">Expiry</Th><Th k="lastUsed">Last used</Th><th>Depends on it</th></tr></thead>
            <tbody>
              {rows.map(k => {
                const pr = policyRisk(k); const unused = k.lastUsed ? daysBetween(e.s.now, k.lastUsed) : null;
                return (
                  <tr key={k.id} className="cursor-pointer hover:bg-canvas/70" onClick={() => nav(`/keys/${k.id}`)} data-testid={`row-${k.id}`}>
                    <td className="align-top"><Link to={`/keys/${k.id}`} className="font-mono text-[12.5px] font-medium text-accent hover:underline" onClick={ev => ev.stopPropagation()}>{k.id}</Link><div className="max-w-[230px] truncate text-[12.5px] text-ink-2" title={k.name}>{k.name}</div>{k.criticality === 'Critical' && <Badge tone="violet" className="mt-1">Critical</Badge>}{k.compromised && <Badge tone="red" className="ml-1 mt-1">Incident</Badge>}</td>
                    <td className="align-top">{k.tool}<div className="text-[12px] text-muted">{k.env}</div></td>
                    <td className="align-top">{k.ownerId ? <PersonName id={k.ownerId} /> : <Badge tone="amber">No owner</Badge>}<div className="text-[12px] text-muted">Backup: {k.backupId ? e.name(k.backupId) : <span className="text-amber-700">none</span>}</div>{k.ownershipUnresolved && k.provisionalOwnerId && <Badge tone="red" className="mt-1">Ownership unresolved</Badge>}</td>
                    <td className="align-top"><RiskBadge level={accessLevel(k)} />{pr.level === 'high' && accessLevel(k) !== 'high' && <div className="mt-1 text-[11.5px] text-muted">High by policy: no end date</div>}</td>
                    <td className="align-top"><KeyStateBadge state={k.state} /></td>
                    <td className={cn('align-top whitespace-nowrap', !expiryOf(k) && 'text-amber-800')}>{expiryOf(k) ? fmtDate(expiryOf(k)) : 'None'}</td>
                    <td className={cn('align-top whitespace-nowrap', unused !== null && unused > 90 && 'text-violet-800')}>{k.lastUsed ? fmtDate(k.lastUsed) : 'Never'}{unused !== null && unused > 90 && <div className="text-[11.5px]">{unused} days ago</div>}</td>
                    <td className="max-w-[220px] align-top text-[12.5px] text-ink-2">{k.dependsOn || <span className="text-muted">None recorded</span>}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
    </>
  );
}
