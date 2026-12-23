import { AlertOctagon, ArrowRight, CalendarX2, ClipboardList, KeyRound, ShieldAlert, TimerReset, UserX } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { workbookFacts } from '@/domain/policy';
import { TABLE_A } from '@/domain/tableA';
import { AuditList } from '@/components/app/domain';
import { accessLevel, highByAccess } from '@/components/app/keyMeta';
import { pendingFor } from '@/components/app/selectors';
import { Button } from '@/components/ui/button';
import { Badge, Card, CardBody, CardHeader, PageHeader, Table } from '@/components/ui/primitives';
import { useEngine } from '@/state/store';
import { useLoadScenario } from '@/components/app/Shell';
import * as React from 'react';
import { Callout } from '@/components/ui/primitives';

function Kpi({ label, value, sub, icon: Icon, to, tone = 'text-ink', testid }: { label: string; value: number | string; sub: string; icon: React.ElementType; to: string; tone?: string; testid: string }) {
  return (
    <Link to={to} className="group rounded-lg border border-line bg-panel p-4 shadow-[0_1px_2px_rgba(15,27,42,0.04)] transition hover:border-line-2 hover:shadow-sm" data-testid={testid}>
      <div className="flex items-center justify-between text-[12.5px] font-medium text-muted"><span>{label}</span><Icon className="size-4 text-slate-400 group-hover:text-accent" /></div>
      <div className={`mt-2 text-[26px] font-semibold tabular-nums leading-none ${tone}`}>{value}</div>
      <div className="mt-1.5 text-[12px] text-muted">{sub}</div>
    </Link>
  );
}

/** Two-minute reviewer path: each step is one click into a real flow. Skippable and remembered per browser. */
function StartHere() {
  const e = useEngine(); const nav = useNavigate(); const load = useLoadScenario();
  const [hidden, setHidden] = React.useState(() => { try { return localStorage.getItem('kag-tour-hidden') === '1'; } catch { return false; } });
  const hide = (v: boolean) => { setHidden(v); try { localStorage.setItem('kag-tour-hidden', v ? '1' : '0'); } catch { /* ignore */ } };
  const go = (persona: string, to: string) => { e.setActor(persona); nav(to); };
  if (hidden) return <div className="mb-4 text-right"><button className="text-[12.5px] font-medium text-accent hover:underline" onClick={() => hide(false)} data-testid="tour-show">Show the 2-minute tour</button></div>;
  const steps: [string, string, () => void][] = [
    ['Paved road', 'Fatima gets a low-risk key instantly, but only with an owner, a backup and an end date.', () => load('fatima')],
    ['High risk, narrowed', 'Nikhil asks for org-wide GitHub admin with no end date. See why it is High, then take least privilege.', () => load('nikhil')],
    ['Decide in Slack', 'Marcus approves a request from the simulated Slack card (the "Slack (simulated)" tab).', () => go('marcus', '/requests/REQ-2401')],
    ['Ownership kept', 'Lisa finds K-013 already does her job and takes it over: no duplicate key.', () => load('lisa')],
    ['Dormant, owner first', 'Neha is asked whether K-026 is still needed; no answer in 14 days goes to the tool admin.', () => go('neha', '/keys/K-026')],
    ['Turned off, verified', 'Kabir releases K-008; revocation needs a dependency check and only counts once verified.', () => go('kabir', '/keys/K-008')],
    ['Accountability', 'Every decision, failure and retry is in the append-only audit trail.', () => go('ravi', '/audit')],
  ];
  return (
    <Card className="mb-4" data-testid="start-here">
      <CardHeader title="Start here: the product in 2 minutes" description="Each step opens a real flow with demo data. Load scenario steps reset the demo first." action={<Button size="sm" variant="ghost" onClick={() => hide(true)} data-testid="tour-hide">Skip</Button>} />
      <CardBody>
        <ol className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
          {steps.map(([t, d, f], i) => (
            <li key={t}><button className="flex h-full w-full flex-col justify-start rounded-md border border-line p-2.5 text-left hover:border-accent hover:bg-accent-soft/40" onClick={f} data-testid={`tour-${i + 1}`}>
              <div className="text-[13px] font-semibold"><span className="mr-1.5 text-accent">{i + 1}</span>{t}</div><div className="mt-0.5 text-[12.5px] text-muted">{d}</div>
            </button></li>
          ))}
        </ol>
      </CardBody>
    </Card>
  );
}

export default function Overview() {
  const e = useEngine(); const nav = useNavigate(); const s = e.s;
  const f = workbookFacts(TABLE_A);
  const fullView = e.isSecurity(s.actorId) || s.actorId === 'ravi';
  const live = e.visibleKeys(s.actorId).filter(k => k.state !== 'revoked_verified');
  const pending = s.requests.filter(r => ['in_review', 'needs_info', 'emergency_pending', 'break_glass_available', 'takeover_pending'].includes(r.state)).length;
  const highAccess = live.filter(highByAccess).length;
  const noOwner = live.filter(k => !k.ownerId).length;
  const noEnd = live.filter(k => !k.endDate && !k.expiresAt).length;
  const overdue = live.filter(k => k.state === 'renewal_overdue').length;
  const openInc = s.incidents.filter(i => i.status === 'open').length;
  const withOwner = live.filter(k => k.ownerId).length, withBackup = live.filter(k => k.backupId).length;
  const myWork = pendingFor(e, s.actorId);
  const tools = [...new Set(s.keys.map(k => k.tool))];
  const chart = tools.map(t => { const ks = live.filter(k => k.tool === t); return { tool: t, High: ks.filter(k => accessLevel(k) === 'high').length, Standard: ks.filter(k => accessLevel(k) === 'standard').length, Low: ks.filter(k => accessLevel(k) === 'low').length }; }).sort((a, b) => (b.High + b.Standard + b.Low) - (a.High + a.Standard + a.Low));
  const perMonthLow = Math.round(40 * f.highAccess / f.n), perMonthHigh = Math.round(40 * 15 / f.n);
  return (
    <>
      <PageHeader title="Overview" description="Live state of the key registry in this demo. It starts from the 35-key sample in the workbook (Table A); figures marked as targets are proposals, not data."
        actions={<><Button variant="primary" onClick={() => nav('/requests/new')}>Request access</Button><Button onClick={() => nav('/scenarios')}>Demo scenarios</Button></>} />
      {!fullView && <Callout tone="neutral" className="mb-4" title={`Showing the ${live.length} keys ${e.name(s.actorId)} can see`} action={<Button size="sm" onClick={() => e.setActor('ravi')}>View as IT (whole registry)</Button>}>Each person sees keys they own, back up, administer or manage. Security and IT see the whole registry.</Callout>}
      <StartHere />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        <Kpi testid="kpi-total" label="Keys in registry" value={live.length} sub={`${TABLE_A.length} from the workbook sample`} icon={KeyRound} to="/keys" />
        <Kpi testid="kpi-high" label="High risk by access" value={highAccess} sub="Admin, sensitive data or org-wide" icon={ShieldAlert} to="/keys?risk=high-access" tone="text-rose-700" />
        <Kpi testid="kpi-noowner" label="No named owner" value={noOwner} sub={`Sample: ${f.noOwner} of ${f.n} (${f.pct(f.noOwner)}%)`} icon={UserX} to="/keys?owner=none" tone="text-amber-700" />
        <Kpi testid="kpi-noend" label="No end date" value={noEnd} sub="High by policy until one is set" icon={CalendarX2} to="/keys?expiry=none" />
        <Kpi testid="kpi-pending" label="Pending requests" value={pending} sub="Awaiting a person" icon={ClipboardList} to="/requests" />
        <Kpi testid="kpi-overdue" label="Renewal overdue" value={overdue} sub="Critical, kept on" icon={TimerReset} to="/keys?state=renewal_overdue" />
        <Kpi testid="kpi-incidents" label="Open incidents" value={openInc} sub="Compromised keys" icon={AlertOctagon} to="/incidents" tone={openInc ? 'text-rose-700' : 'text-ink'} />
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-[1.35fr_1fr]">
        <Card>
          <CardHeader title="Success metrics: baseline and proposed targets" description="Baselines come from the workbook sample or the assignment brief. Targets are illustrative and will be reset from real data after launch." />
          <Table>
            <thead><tr><th>Metric</th><th>Baseline (source)</th><th>Now in demo</th><th>Proposed target</th></tr></thead>
            <tbody>
              <tr><td className="font-medium">Named-owner coverage</td><td>{f.owned}/{f.n} = {f.pct(f.owned)}% <Badge>Table A</Badge></td><td className="tabular-nums">{withOwner}/{live.length} = {Math.round(withOwner / live.length * 100)}%</td><td>100% for new keys; legacy rising monthly <Badge tone="violet">Illustrative</Badge></td></tr>
              <tr><td className="font-medium">Backup-owner coverage</td><td>0/{f.n} = 0% <Badge>Table A</Badge></td><td className="tabular-nums">{withBackup}/{live.length} = {Math.round(withBackup / live.length * 100)}%</td><td>100% for new keys <Badge tone="violet">Illustrative</Badge></td></tr>
              <tr><td className="font-medium">Time to identify owner and purpose in an incident</td><td>3 days for the last leak <Badge>Assignment</Badge></td><td className="text-muted">Measured per incident</td><td>Under 15 minutes <Badge tone="violet">Illustrative</Badge></td></tr>
              <tr><td className="font-medium">Time to a working key</td><td>5 days via IT; 2 min self-made <Badge>Assignment</Badge></td><td className="text-muted">Low risk: instant</td><td>Low under 2 min; Standard under 4 working hours <Badge tone="violet">Illustrative</Badge></td></tr>
              <tr><td className="font-medium">Bypass rate</td><td>Not measurable before launch</td><td className="tabular-nums">{s.findings.filter(x => x.queue === 'bypass' && x.foundKey).length} found</td><td>Under 10%; warn if rising 2 months in a row <Badge tone="violet">Illustrative</Badge></td></tr>
            </tbody>
          </Table>
          <CardBody className="border-t border-line pt-3 text-[12.5px] text-muted">The three ownership measures are reported separately and never combined into one score. Warning signal: backup coverage lagging owner coverage, or trace time staying slow while owner coverage rises.</CardBody>
        </Card>
        <Card>
          <CardHeader title="Keys by tool and access risk" description="Access risk ignores the end-date rule, so the chart shows what each key can reach." />
          <CardBody className="h-[290px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chart} margin={{ top: 4, right: 8, left: -18, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e3e7ed" />
                <XAxis dataKey="tool" tick={{ fontSize: 11 }} interval={0} angle={-30} textAnchor="end" height={52} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip contentStyle={{ fontSize: 12, borderRadius: 8 }} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="High" stackId="a" fill="#be123c" />
                <Bar dataKey="Standard" stackId="a" fill="#0369a1" />
                <Bar dataKey="Low" stackId="a" fill="#059669" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardBody>
        </Card>
      </div>

      <div className="mt-5 grid gap-5 xl:grid-cols-3">
        <Card>
          <CardHeader title="Your work" description={`Viewing as ${e.name(s.actorId)}`} action={<Button size="sm" variant="ghost" onClick={() => nav('/approvals')}>Inbox <ArrowRight /></Button>} />
          <CardBody>{myWork.length ? <ul className="space-y-2 text-[13px]">{myWork.map(r => <li key={r.id}><Link className="font-mono text-accent hover:underline" to={`/requests/${r.id}`}>{r.id}</Link> · {r.tool} · {e.name(r.requesterId)}</li>)}</ul> : <p className="text-[13px] text-muted">No decisions are waiting for you. Switch persona to see another role's work.</p>}</CardBody>
        </Card>
        <Card>
          <CardHeader title="How much will reach security?" description="Evidence for the routing target" />
          <CardBody className="space-y-2.5 text-[13px]">
            <p><b>High by access: {f.highAccess}–15 of {f.n} ({f.highAccessPct}–43%).</b> Admin rights or sensitive data in the workbook's risk column is {f.highAccess}; the central rule also counts org-wide scope (K-009, K-014), giving 15.</p>
            <p><b>High by current policy: {f.n} of {f.n}.</b> No legacy key has an end date, and a missing end date alone makes a key High. This describes today's keys, not new requests.</p>
            <p><b>Projected High request volume: about {perMonthLow}–{perMonthHigh} a month.</b> An illustrative estimate of new requests that are High by access (40 new keys a month, each with an end date). The earlier "under 10%" aim is not supported. Track the share and narrowing rate for two months, then set the target.</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent governance events" action={<Button size="sm" variant="ghost" onClick={() => nav('/audit')}>All <ArrowRight /></Button>} />
          <CardBody><AuditList entries={s.audit.filter(a => a.type !== 'clock' && a.type !== 'simulation').slice(-6).reverse()} compact linkRefs /></CardBody>
        </Card>
      </div>
    </>
  );
}
