import { Activity, AlertOctagon, BookOpen, Check, ChevronDown, ClipboardList, Clock3, FileClock, FlaskConical, Inbox, KeyRound, LayoutDashboard, Menu, PlusCircle, RotateCcw, ScrollText, ShieldCheck, X } from 'lucide-react';
import * as React from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { SCENARIOS } from '@/domain/scenarios';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/primitives';
import { Toaster, toast } from '@/components/ui/toast';
import { resetDemo, useEngine, useUi } from '@/state/store';
import { cn, fmtDateTime } from '@/lib/utils';
import { SimulationPanel } from './SimulationPanel';
import { pendingCountFor } from './selectors';

const PERSONA_GROUPS: [string, string[]][] = [
  ['Scenario requesters', ['fatima', 'nikhil', 'lisa', 'sana']],
  ['Managers', ['anjali', 'elena', 'carlos', 'sam']],
  ['Tool admins', ['neha', 'marcus', 'omar', 'jin', 'rahul', 'kabir']],
  ['Security and IT', ['aditi', 'ben', 'mia', 'ravi']],
  ['Other employees', ['karan', 'priya']],
];

export function PersonaSwitcher() {
  const e = useEngine();
  return (
    <label className="flex items-center gap-2 text-[12.5px]">
      <span className="hidden text-muted sm:inline">Viewing as</span>
      <select id="persona" data-testid="persona" aria-label="Switch persona" value={e.s.actorId} onChange={ev => { e.setActor(ev.target.value); toast('success', `Now viewing as ${e.name(ev.target.value)}`, 'Personas stand in for sign-in in this demo.'); }}
        className="h-8 max-w-[260px] rounded-md border border-line-2 bg-panel px-2 text-[13px] font-medium">
        {PERSONA_GROUPS.map(([g, ids]) => (
          <optgroup key={g} label={g}>{ids.map(id => { const p = e.s.people.find(x => x.id === id)!; return <option key={id} value={id}>{p.name} · {p.title}{p.status === 'left' ? ' (left)' : ''}</option>; })}</optgroup>
        ))}
      </select>
    </label>
  );
}

/** Resets the demo and starts a guided scenario. Shared by the banner menu and the Overview's "Start here" tour. */
export function useLoadScenario() {
  const nav = useNavigate(); const { setScenario } = useUi();
  return (id: string) => { const sc = SCENARIOS.find(x => x.id === id)!; resetDemo(sc.actor); setScenario(id); nav(sc.start); toast('success', `${sc.person}: ${sc.title}`, 'Demo data reset to the seeded state. Follow the guide at the top of the page.'); };
}

function DemoBanner() {
  const loadScenario = useLoadScenario(); const nav = useNavigate(); const { setScenario } = useUi();
  const [open, setOpen] = React.useState(false);
  const load = (id: string) => { setOpen(false); loadScenario(id); };
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 bg-brand px-4 py-1.5 text-[12.5px] text-slate-100" role="region" aria-label="Demo mode">
      <span className="inline-flex items-center gap-1.5 font-semibold text-white"><FlaskConical className="size-3.5 text-teal-300" />Demo mode</span>
      <span className="text-slate-300">Simulated data and integrations. No real API keys, secrets or external systems are created or changed.</span>
      <span className="flex-1" />
      <div className="relative">
        <button className="inline-flex items-center gap-1 rounded px-2 py-1 font-medium text-white hover:bg-white/10" onClick={() => setOpen(v => !v)} aria-expanded={open} data-testid="load-scenario">Load scenario <ChevronDown className="size-3.5" /></button>
        {open && (
          <div className="absolute right-0 z-50 mt-1 w-72 rounded-lg border border-line bg-panel p-1 text-ink shadow-xl" role="menu">
            {SCENARIOS.map(sc => <button key={sc.id} role="menuitem" data-testid={`load-${sc.id}`} className="block w-full rounded-md px-3 py-2 text-left hover:bg-canvas" onClick={() => load(sc.id)}><div className="text-[13px] font-medium">{sc.person}</div><div className="text-[12px] text-muted">{sc.title}</div></button>)}
          </div>
        )}
      </div>
      <button className="inline-flex items-center gap-1 rounded px-2 py-1 font-medium text-white hover:bg-white/10" data-testid="reset-demo" onClick={() => { resetDemo(); setScenario(null); nav('/overview'); toast('success', 'Demo data reset', 'Back to the seeded state: 35 keys from the workbook, launch day plus one week.'); }}><RotateCcw className="size-3.5" />Reset demo data</button>
    </div>
  );
}

function ScenarioGuide() {
  const e = useEngine(); const { scenario, setScenario, guideOpen, setGuideOpen } = useUi(); const nav = useNavigate();
  const sc = SCENARIOS.find(x => x.id === scenario);
  if (!sc) return null;
  const tracked = sc.steps.filter(st => st.done); const doneCount = tracked.filter(st => st.done!(e.s)).length;
  // An untracked step counts as done once any later tracked step is done.
  const isDone = (i: number) => sc.steps[i].done ? sc.steps[i].done!(e.s) : sc.steps.slice(i + 1).some(x => x.done?.(e.s));
  const current = sc.steps.findIndex((_, i) => !isDone(i));
  const focus = current === -1 ? sc.steps.length - 1 : current;
  const Step = ({ i }: { i: number }) => {
    const st = sc.steps[i]; const done = isDone(i); const link = st.link?.(e.s);
    return (
      <li className="flex gap-2.5 text-[13px]">
        <span className={cn('mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold', done ? 'bg-emerald-600 text-white' : i === focus ? 'bg-accent text-white' : 'bg-canvas text-muted ring-1 ring-line')}>{done ? <Check className="size-3" /> : i + 1}</span>
        <div className="min-w-0">
          <p className={cn(done && 'text-muted', i === focus && !done && 'font-medium')}>{st.text}</p>
          <div className="mt-0.5 flex flex-wrap gap-3">
            {st.persona && e.s.actorId !== st.persona && <button className="text-[12px] font-medium text-accent hover:underline" onClick={() => { e.setActor(st.persona!); toast('success', `Now viewing as ${e.name(st.persona)}`); }} data-testid="guide-switch">Switch to {e.name(st.persona)}</button>}
            {link && <button className="text-[12px] font-medium text-accent hover:underline" onClick={() => nav(link)}>Open</button>}
          </div>
        </div>
      </li>
    );
  };
  return (
    <section className="mb-5 rounded-lg border border-teal-200 bg-accent-soft/60 px-4 py-3" aria-label="Scenario guide" data-testid="scenario-guide">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[13px]"><BookOpen className="size-4 text-accent" /><span className="font-semibold">{sc.person}: {sc.title}</span><Badge tone="teal">{doneCount}/{tracked.length} checkpoints</Badge></div>
        <div className="flex gap-1">
          <button className="rounded px-2 py-1 text-[12px] font-medium text-accent hover:bg-white/60" onClick={() => setGuideOpen(!guideOpen)} aria-expanded={guideOpen} data-testid="guide-toggle">{guideOpen ? 'Show current step only' : 'Show all steps'}</button>
          <button className="rounded p-1 text-muted hover:bg-white/60" onClick={() => setScenario(null)} aria-label="Close scenario"><X className="size-4" /></button>
        </div>
      </div>
      <ol className="mt-2.5 space-y-2">{guideOpen ? sc.steps.map((_, i) => <Step key={i} i={i} />) : <Step i={focus} />}</ol>
    </section>
  );
}

const NAV: { to: string; label: string; icon: React.ElementType; badge?: 'approvals' | 'incidents' }[] = [
  { to: '/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/keys', label: 'API key inventory', icon: KeyRound },
  { to: '/requests/new', label: 'Request access', icon: PlusCircle },
  { to: '/requests', label: 'Requests', icon: ClipboardList },
  { to: '/approvals', label: 'Approval inbox', icon: Inbox, badge: 'approvals' },
  { to: '/incidents', label: 'Incident center', icon: AlertOctagon, badge: 'incidents' },
  { to: '/governance', label: 'Governance and policy', icon: ShieldCheck },
  { to: '/audit', label: 'Audit history', icon: ScrollText },
];

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const e = useEngine();
  const pending = pendingCountFor(e, e.s.actorId);
  const openInc = e.s.incidents.filter(i => i.status === 'open').length;
  return (
    <nav className="flex h-full flex-col" aria-label="Main">
      <Link to="/" className="flex items-center gap-2.5 px-4 pb-4 pt-4" data-testid="home-link">
        <div className="flex size-8 items-center justify-center rounded-md bg-brand"><svg viewBox="0 0 32 32" className="size-5" aria-hidden><path d="M9 21l7-11 7 11h-4.2L16 16.6 13.2 21z" fill="#5eead4" /></svg></div>
        <div className="leading-tight"><div className="text-[14px] font-semibold">Kestrel</div><div className="text-[11.5px] text-muted">Access Governance</div></div>
      </Link>
      <div className="space-y-0.5 px-2">
        {NAV.map(n => (
          <NavLink key={n.to} to={n.to} end={n.to === '/overview' || n.to === '/requests'} onClick={onNavigate}
            className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-ink-2 hover:bg-canvas', isActive && 'bg-accent-soft text-accent')}>
            <n.icon className="size-4 shrink-0" /><span className="flex-1">{n.label}</span>
            {n.badge === 'approvals' && pending > 0 && <Badge tone="teal" aria-label={`${pending} waiting`} data-testid="approvals-badge">{pending}</Badge>}
            {n.badge === 'incidents' && openInc > 0 && <Badge tone="red">{openInc}</Badge>}
          </NavLink>
        ))}
      </div>
      <div className="mt-6 px-2">
        <div className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-muted">Demo</div>
        <NavLink to="/scenarios" onClick={onNavigate} className={({ isActive }) => cn('flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[13px] font-medium text-ink-2 hover:bg-canvas', isActive && 'bg-accent-soft text-accent')}><BookOpen className="size-4" />Demo scenarios</NavLink>
      </div>
      <div className="mt-auto border-t border-line px-4 py-3 text-[11.5px] leading-relaxed text-muted">Prototype for the Oleria Product Intern assignment by Prakash Bhabad. Existing keys from the 35-key mock inventory.</div>
    </nav>
  );
}

export function Shell() {
  const e = useEngine(); const { setSimOpen } = useUi(); const loc = useLocation();
  const [mobileNav, setMobileNav] = React.useState(false);
  React.useEffect(() => { setMobileNav(false); document.getElementById('main')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [loc.pathname]);
  const anyFailure = e.s.sim.network !== 'ok' || e.s.sim.slackDown || e.s.sim.notifyFail || e.s.sim.approvalServiceDown || e.s.sim.staleInventory || e.s.sim.revocationFail || Object.values(e.s.sim.toolDown).some(Boolean);
  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[70] focus:rounded focus:bg-panel focus:px-3 focus:py-2">Skip to content</a>
      <DemoBanner />
      <div className="flex">
        <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 border-r border-line bg-panel lg:block"><Sidebar /></aside>
        {mobileNav && <div className="fixed inset-0 z-40 lg:hidden"><div className="absolute inset-0 bg-slate-900/30" onClick={() => setMobileNav(false)} /><aside className="absolute inset-y-0 left-0 w-[260px] border-r border-line bg-panel shadow-xl"><Sidebar onNavigate={() => setMobileNav(false)} /></aside></div>}
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-panel/95 px-4 backdrop-blur lg:px-6">
            <button className="rounded p-1.5 hover:bg-canvas lg:hidden" onClick={() => setMobileNav(true)} aria-label="Open navigation"><Menu className="size-5" /></button>
            <div className="hidden items-center gap-1.5 text-[12.5px] text-muted md:flex" title="Simulated clock"><Clock3 className="size-3.5" />{fmtDateTime(new Date(e.s.now).toISOString())} IST <span className="text-slate-400">(simulated)</span></div>
            <div className="flex-1" />
            <PersonaSwitcher />
            <Button size="sm" variant={anyFailure ? 'dangerOutline' : 'outline'} onClick={() => setSimOpen(true)} data-testid="open-simulation"><Activity />Simulation{anyFailure && <span className="ml-0.5 size-1.5 rounded-full bg-rose-600" aria-label="failure simulation active" />}</Button>
          </header>
          <GlobalAlerts />
          <main id="main" tabIndex={-1} className="mx-auto w-full max-w-[1320px] px-4 py-6 focus:outline-none lg:px-6"><ScenarioGuide /><Outlet /></main>
        </div>
      </div>
      <SimulationPanel />
      <Toaster />
    </div>
  );
}

function GlobalAlerts() {
  const e = useEngine(); const s = e.s.sim;
  const items: { tone: string; text: string }[] = [];
  if (s.approvalServiceDown) items.push({ tone: 'bg-rose-50 text-rose-900 border-rose-200', text: 'Approval service unavailable (simulated). Decisions cannot be saved and nothing will be lost. Emergency requesters can open restricted break-glass now.' });
  if (s.slackDown) items.push({ tone: 'bg-amber-50 text-amber-950 border-amber-200', text: 'Slack unavailable (simulated). Notifications fall back to email; every decision can still be made here.' });
  const down = Object.entries(s.toolDown).filter(([, v]) => v).map(([t]) => t);
  if (down.length) items.push({ tone: 'bg-amber-50 text-amber-950 border-amber-200', text: `${down.join(', ')} integration unavailable (simulated). Keys there can't be issued or revoked until it recovers; affected items show a retry.` });
  if (s.staleInventory) items.push({ tone: 'bg-amber-50 text-amber-950 border-amber-200', text: 'Salesforce inventory is stale: last synced 9 days ago (simulated). Its reconciliation findings are flagged and not acted on.' });
  if (!items.length) return null;
  return <div className="space-y-px">{items.map((x, i) => <div key={i} role="alert" className={cn('border-b px-4 py-2 text-[12.5px] lg:px-6', x.tone)}><FileClock className="mr-1.5 inline size-3.5" />{x.text}</div>)}</div>;
}
