import { ArrowRight } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useLoadScenario } from '@/components/app/Shell';
import { resetDemo, useEngine } from '@/state/store';

/**
 * Front page for a reviewer with three minutes: the problem in the sample's own numbers,
 * then the four Table B requests and three decider moments, each one click into the real flow.
 * No logic of its own: every button loads an existing scenario or opens an existing page.
 */

const REQUESTS = [
  { id: 'fatima', who: 'Fatima Khan', role: 'CS analyst', ask: 'Read Salesforce accounts for a renewal dashboard', route: 'Low', tone: 'bg-emerald-50 text-emerald-800 ring-emerald-200', outcome: 'Key in under 2 minutes', how: 'The fast path still makes her name an owner, a backup and an end date.' },
  { id: 'nikhil', who: 'Nikhil Rao', role: 'ML engineer', ask: 'Admin on every GitHub repo, with no end date', route: 'High', tone: 'bg-rose-50 text-rose-800 ring-rose-200', outcome: 'Narrowed to named repos, 90 days', how: 'See why it is High, then the GitHub admin grants less. Risk is re-checked on what is granted.' },
  { id: 'lisa', who: 'Lisa Wong', role: 'Marketing Ops', ask: 'Sync HubSpot leads into Salesforce', route: 'Duplicate', tone: 'bg-amber-50 text-amber-800 ring-amber-200', outcome: 'No new key', how: 'K-013 already does this job and its owner left. She takes it over.' },
  { id: 'sana', who: 'Sana Qureshi', role: 'SRE, on call', ask: 'PagerDuty sync is down during an incident', route: 'Emergency', tone: 'bg-sky-50 text-sky-800 ring-sky-200', outcome: '24-hour key, always reviewed', how: 'The on-call lead approves in one tap. No answer in 15 minutes: restricted break-glass.' },
];

const DECIDERS = [
  { key: 'slack', who: 'Marcus, GitHub admin', title: 'Decide from Slack', how: 'Approve, narrow, ask or decline on a simulated Slack card. Same rules as the web.', persona: 'marcus', to: '/requests/REQ-2401' },
  { key: 'dormant', who: 'Neha, key owner', title: '"Is this key still needed?"', how: 'K-026 has not been used for 90 days. The owner is asked first; nothing is switched off on its own.', persona: 'neha', to: '/keys/K-026' },
  { key: 'revoke', who: 'Kabir, key owner', title: 'Turn a key off, and prove it', how: 'Kabir no longer needs K-008. Before it is revoked, someone checks what depends on it, and it only counts as off once verified.', persona: 'kabir', to: '/keys/K-008' },
];

export default function Landing() {
  const load = useLoadScenario(); const e = useEngine(); const nav = useNavigate();
  const open = (persona: string, to: string) => { resetDemo(persona); e.setActor(persona); nav(to); };
  return (
    <div className="min-h-screen bg-canvas text-ink" data-testid="landing">
      <header className="border-b border-line bg-panel">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-5 py-3">
          <div className="flex size-7 items-center justify-center rounded-md bg-brand"><svg viewBox="0 0 32 32" className="size-4" aria-hidden><path d="M9 21l7-11 7 11h-4.2L16 16.6 13.2 21z" fill="#5eead4" /></svg></div>
          <span className="text-[14px] font-semibold">Kestrel API keys</span>
          <span className="hidden text-[12.5px] text-muted sm:inline">· prototype with mock data; no real keys are made</span>
          <span className="flex-1" />
          <Link to="/overview" className="text-[13px] font-medium text-accent hover:underline" data-testid="open-workspace">Open the full workspace</Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-16 pt-10">
        <p className="text-[12.5px] font-medium uppercase tracking-wide text-muted">Oleria Product Intern assignment · Prakash Bhabad</p>
        <h1 className="mt-2 max-w-3xl text-[30px] font-semibold leading-tight tracking-tight sm:text-[34px]">Every key at Kestrel should have a person, a purpose and an end date.</h1>
        <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-ink-2">Today anyone with admin rights makes a key in 2 minutes and tells nobody. The last IT process took 5 days, so people go around it. This prototype makes the sanctioned way the faster way, and makes every key traceable and safe to turn off.</p>

        <dl className="mt-7 grid gap-3 sm:grid-cols-3" aria-label="From the 35-key sample of the 600 keys found">
          {[['14 of 35', 'keys have no owner'], ['0 of 35', 'keys have an end date'], ['3 days', 'to find out what a leaked key could reach']].map(([n, t]) => (
            <div key={t} className="rounded-lg border border-line bg-panel px-4 py-3"><dt className="sr-only">{t}</dt><dd><div className="text-[24px] font-semibold tabular-nums">{n}</div><div className="text-[13px] text-muted">{t}</div></dd></div>
          ))}
        </dl>
        <p className="mt-2 text-[12px] text-muted">Sample of 35 mock keys (Table A); the leak is from the assignment.</p>

        <h2 className="mt-10 text-[18px] font-semibold">Play one of the four requests</h2>
        <p className="mt-1 text-[13.5px] text-muted">Each one resets the demo and opens the real form, with a short guide at the top.</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {REQUESTS.map(r => (
            <button key={r.id} onClick={() => load(r.id)} data-testid={`play-${r.id}`} className="group flex flex-col rounded-lg border border-line bg-panel p-4 text-left transition hover:border-accent hover:shadow-sm">
              <div className="flex items-center gap-2"><span className="text-[14px] font-semibold">{r.who}</span><span className="text-[12.5px] text-muted">{r.role}</span><span className="flex-1" /><span className={`rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ${r.tone}`}>{r.route}</span></div>
              <div className="mt-2 text-[15px]">"{r.ask}"</div>
              <div className="mt-2 text-[13px] text-ink-2"><span className="font-medium">{r.outcome}.</span> {r.how}</div>
              <div className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent">Play as {r.who.split(' ')[0]}<ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" /></div>
            </button>
          ))}
        </div>

        <h2 className="mt-10 text-[18px] font-semibold">Then sit on the other side</h2>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {DECIDERS.map(d => (
            <button key={d.key} onClick={() => open(d.persona, d.to)} data-testid={`decide-${d.key}`} className="group flex flex-col rounded-lg border border-line bg-panel p-4 text-left transition hover:border-accent hover:shadow-sm">
              <div className="text-[12.5px] text-muted">{d.who}</div>
              <div className="mt-1 text-[14.5px] font-semibold">{d.title}</div>
              <div className="mt-1.5 flex-1 text-[13px] text-ink-2">{d.how}</div>
              <div className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-accent">Open<ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" /></div>
            </button>
          ))}
        </div>

        <div className="mt-10 rounded-lg border border-line bg-panel p-4">
          <h2 className="text-[14px] font-semibold">Three things it never does</h2>
          <ul className="mt-2 grid gap-1.5 text-[13.5px] text-ink-2 sm:grid-cols-3">
            <li>Switch a key off on its own: dormant or expired keys go to a person.</li>
            <li>Let anyone approve their own request.</li>
            <li>Show a secret value.</li>
          </ul>
        </div>

        <div className="mt-8 flex flex-wrap items-center gap-x-4 gap-y-2 text-[13px]">
          <Link to="/overview" className="inline-flex items-center gap-1 font-medium text-accent hover:underline">Open the full workspace: inventory, approvals, incidents, audit<ArrowRight className="size-3.5" /></Link>
        </div>
        <p className="mt-6 text-[12px] text-muted">Simulated: sign-in (you switch people instead), Slack, each tool's API, time. Rules run in the browser, not on a server. Built with AI assistance, as the brief explains.</p>
      </main>
    </div>
  );
}
