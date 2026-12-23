import * as React from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('rounded-lg border border-line bg-panel shadow-[0_1px_2px_rgba(15,27,42,0.04)]', className)} {...p} />;
}
export function CardHeader({ title, description, action, className }: { title: React.ReactNode; description?: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn('flex items-start justify-between gap-3 border-b border-line px-4 py-3', className)}>
      <div className="min-w-0"><h2 className="text-[14px] font-semibold">{title}</h2>{description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}</div>
      {action}
    </div>
  );
}
export function CardBody({ className, ...p }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('p-4', className)} {...p} />; }

type Tone = 'neutral' | 'green' | 'blue' | 'amber' | 'red' | 'violet' | 'teal' | 'slate';
const tones: Record<Tone, string> = {
  neutral: 'bg-slate-100 text-slate-700 ring-slate-200',
  slate: 'bg-slate-800 text-white ring-slate-800',
  green: 'bg-emerald-50 text-emerald-800 ring-emerald-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  amber: 'bg-amber-50 text-amber-900 ring-amber-200',
  red: 'bg-rose-50 text-rose-800 ring-rose-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
  teal: 'bg-accent-soft text-accent ring-teal-200',
};
export function Badge({ tone = 'neutral', className, children, dot, ...p }: React.HTMLAttributes<HTMLSpanElement> & { tone?: Tone; dot?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-medium ring-1 ring-inset', tones[tone], className)} {...p}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" aria-hidden />}{children}
    </span>
  );
}
export type { Tone };

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(({ className, ...p }, ref) =>
  <input ref={ref} className={cn('h-9 w-full rounded-md border border-line-2 bg-panel px-3 text-[13.5px] placeholder:text-slate-400 focus:border-focus focus:outline-none focus:ring-2 focus:ring-blue-100 aria-[invalid=true]:border-rose-400', className)} {...p} />);
Input.displayName = 'Input';
export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) =>
  <textarea ref={ref} className={cn('min-h-[84px] w-full rounded-md border border-line-2 bg-panel px-3 py-2 text-[13.5px] placeholder:text-slate-400 focus:border-focus focus:outline-none focus:ring-2 focus:ring-blue-100 aria-[invalid=true]:border-rose-400', className)} {...p} />);
Textarea.displayName = 'Textarea';
export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(({ className, ...p }, ref) =>
  <select ref={ref} className={cn('h-9 w-full rounded-md border border-line-2 bg-panel px-2.5 text-[13.5px] focus:border-focus focus:outline-none focus:ring-2 focus:ring-blue-100 aria-[invalid=true]:border-rose-400', className)} {...p} />);
Select.displayName = 'Select';

export function Field({ label, htmlFor, hint, error, warn, children, required, className }: { label: React.ReactNode; htmlFor?: string; hint?: React.ReactNode; error?: string | null; warn?: string | null; children: React.ReactNode; required?: boolean; className?: string }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-medium text-ink">{label}{required && <span className="ml-0.5 text-rose-600" aria-hidden>*</span>}</label>
      {children}
      {error ? <p className="text-[12.5px] text-rose-700" role="alert" id={htmlFor ? htmlFor + '-err' : undefined}>{error}</p> : warn ? <p className="text-[12.5px] text-amber-800">{warn}</p> : hint ? <p className="text-[12.5px] text-muted">{hint}</p> : null}
    </div>
  );
}

export function Callout({ tone = 'info', title, children, icon, className, action }: { tone?: 'info' | 'success' | 'warn' | 'danger' | 'neutral'; title?: React.ReactNode; children?: React.ReactNode; icon?: React.ReactNode; className?: string; action?: React.ReactNode }) {
  const t = { info: 'border-sky-200 bg-sky-50 text-sky-950', success: 'border-emerald-200 bg-emerald-50 text-emerald-950', warn: 'border-amber-200 bg-amber-50 text-amber-950', danger: 'border-rose-200 bg-rose-50 text-rose-950', neutral: 'border-line bg-canvas text-ink' }[tone];
  return (
    <div role={tone === 'danger' || tone === 'warn' ? 'alert' : 'status'} className={cn('flex gap-3 rounded-lg border px-3.5 py-3 text-[13px]', t, className)}>
      {icon && <div className="mt-0.5 shrink-0 [&_svg]:size-4">{icon}</div>}
      <div className="min-w-0 flex-1">{title && <div className="font-semibold">{title}</div>}{children && <div className={cn(title && 'mt-0.5', 'leading-relaxed')}>{children}</div>}</div>
      {action && <div className="shrink-0 self-center">{action}</div>}
    </div>
  );
}

export function Kv({ items, className }: { items: [React.ReactNode, React.ReactNode][]; className?: string }) {
  return (
    <dl className={cn('grid grid-cols-[minmax(110px,34%)_1fr] gap-x-4 gap-y-2.5 text-[13px]', className)}>
      {items.map(([k, v], i) => <React.Fragment key={i}><dt className="text-muted">{k}</dt><dd className="min-w-0 break-words text-ink">{v}</dd></React.Fragment>)}
    </dl>
  );
}

export function Empty({ title, children, icon }: { title: string; children?: React.ReactNode; icon?: React.ReactNode }) {
  return <div className="flex flex-col items-center px-6 py-10 text-center">{icon && <div className="mb-2 text-slate-400 [&_svg]:size-6">{icon}</div>}<p className="font-medium text-ink">{title}</p>{children && <p className="mt-1 max-w-md text-[13px] text-muted">{children}</p>}</div>;
}

export function PageHeader({ title, description, actions, eyebrow }: { title: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; eyebrow?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">{eyebrow && <div className="mb-1 text-[12px] font-medium text-muted">{eyebrow}</div>}<h1 className="text-[22px] font-semibold">{title}</h1>{description && <p className="mt-1 max-w-3xl text-[13.5px] text-muted">{description}</p>}</div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Table({ className, ...p }: React.TableHTMLAttributes<HTMLTableElement>) {
  return <div className="w-full overflow-x-auto"><table className={cn('w-full border-collapse text-left text-[13px] [&_th]:whitespace-nowrap [&_th]:border-b [&_th]:border-line [&_th]:bg-canvas/70 [&_th]:px-3 [&_th]:py-2 [&_th]:text-[11.5px] [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wide [&_th]:text-muted [&_td]:border-b [&_td]:border-line [&_td]:px-3 [&_td]:py-2.5 [&_td]:align-top [&_tbody_tr:last-child_td]:border-b-0', className)} {...p} /></div>;
}
