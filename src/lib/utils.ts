import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
export const cn = (...v: ClassValue[]) => twMerge(clsx(v));

const IST: Intl.DateTimeFormatOptions = { timeZone: 'Asia/Kolkata' };
export const fmtDateTime = (iso?: string | null) => iso ? new Date(iso).toLocaleString('en-GB', { ...IST, day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—';
export const fmtDate = (d?: string | null) => d ? new Date(d.length === 10 ? d + 'T12:00:00+05:30' : d).toLocaleDateString('en-GB', { ...IST, day: 'numeric', month: 'short', year: 'numeric' }) : '—';
export const fmtDuration = (ms: number) => { const m = Math.max(0, Math.round(ms / 60e3)); if (m < 60) return `${m} min`; const h = Math.floor(m / 60); return h < 48 ? `${h}h ${m % 60}m` : `${Math.floor(h / 24)} days`; };
export const daysBetween = (a: number, b: string) => Math.floor((a - new Date(b).getTime()) / 864e5);
