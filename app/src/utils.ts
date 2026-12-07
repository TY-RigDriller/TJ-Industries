import { REMINDER_DAYS } from './config';
import type { Customer } from './types';

export const digits = (s: unknown) =>
  String(s ?? '')
    .replace(/\D/g, '')
    .replace(/^00/, '');

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.trim());

export const daysSince = (t: number) => (t ? Math.floor((Date.now() - t) / 86400000) : null);

export const isDue = (c: Customer) => !c.lastReminded || (daysSince(c.lastReminded) ?? 0) >= REMINDER_DAYS;

export function remindedText(c: Customer) {
  const d = daysSince(c.lastReminded);
  if (d === null) return 'never reminded';
  if (d === 0) return 'last reminded today';
  return 'last reminded ' + d + (d === 1 ? ' day ago' : ' days ago');
}

export function fmtDateTime(t: number) {
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}, ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export const fillName = (template: string, name: string) => template.split('{name}').join(name || 'there');

export const waLink = (phoneDigits: string, text?: string) =>
  'https://wa.me/' + digits(phoneDigits) + (text ? '?text=' + encodeURIComponent(text) : '');

export const mailLink = (to: string, subject: string, body: string) =>
  'mailto:' + to + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);

export const newClientId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);

/** The text sent by the "Send on WhatsApp / email" fallback. The owner panel paste box reads this format back. */
export function enquiryText(v: { name: string; phone: string; email: string; message: string; optin: boolean }) {
  return (
    'New enquiry from ' + v.name + ' (+' + digits(v.phone) + ')' + (v.email ? ' ' + v.email : '') + ': ' + v.message +
    ' | Monthly updates: ' + (v.optin ? 'Yes' : 'No')
  );
}

export type Parsed = { name: string; phone: string; email: string; message: string; optin?: boolean };

/**
 * Reads an enquiry pasted from WhatsApp or email.
 * 1) The app/website format: "New enquiry from NAME (+NUMBER) EMAIL: MESSAGE | Monthly updates: Yes/No"
 * 2) Plain text: finds a phone number, an email, a "Name:" line (or a short first line), and the rest as the message.
 */
export function parseEnquiryText(raw: string): Parsed | null {
  const text = raw.trim();
  if (!text) return null;
  const m = text.match(
    /New (?:enquiry|quote request) from\s+(.+?)\s*\(\+?([\d\s-]{6,})\)\s*(?:(\S+@\S+)\s*)?:\s*([\s\S]*?)(?:\s*\|\s*Monthly updates:\s*(Yes|No))?\s*$/i,
  );
  if (m) {
    return { name: m[1].trim(), phone: '+' + digits(m[2]), email: m[3] || '', message: m[4].trim(), optin: m[5] ? /yes/i.test(m[5]) : undefined };
  }

  const emailM = text.match(/[^\s@<>()]+@[^\s@<>()]+\.[a-z]{2,}/i);
  const phoneM = text.match(/(\+?\d[\d\s().-]{6,}\d)/);
  const email = emailM ? emailM[0] : '';
  const phoneDigits = phoneM ? digits(phoneM[1]) : '';
  const phone = phoneDigits.length >= 7 ? '+' + phoneDigits : '';

  let name = '';
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const named = text.match(/(?:^|\n)\s*(?:name|from)\s*[:\-]\s*(.+)/i);
  if (named) name = named[1].replace(emailM?.[0] ?? '', '').replace(phoneM?.[1] ?? '', '').replace(/[<>()]/g, '').trim();
  else if (lines.length > 1 && lines[0].length <= 50 && !/\d{5,}|@/.test(lines[0])) name = lines[0];

  const rest = lines
    .filter((l) => l !== name && !/^(name|from|phone|mobile|whatsapp|email|e-mail)\s*[:\-]/i.test(l))
    .map((l) => l.replace(/^(message|msg|details)\s*[:\-]\s*/i, ''))
    .filter((l) => l && l !== email && digits(l) !== phoneDigits)
    .join('\n')
    .trim();

  if (!phone && !email) return null;
  return { name, phone, email, message: rest };
}

export function toCsv(rows: Customer[]) {
  const q = (s: unknown) => '"' + String(s ?? '').replace(/"/g, '""') + '"';
  const head = 'name,phone,email,source,last_reminded';
  const body = rows.map((c) =>
    [q(c.name), q('+' + c.phone), q(c.email), q(c.source === 'enquiry' ? 'enquiry form' : 'added by you'), c.lastReminded ? new Date(c.lastReminded).toISOString().slice(0, 10) : ''].join(','),
  );
  return [head, ...body].join('\n');
}
