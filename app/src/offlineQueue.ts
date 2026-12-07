import { api, ApiError } from './api';
import { KEYS, load, save } from './storage';
import type { EnquiryPayload } from './types';

/** Enquiries that could not be sent yet. They are retried automatically. */

let flushing = false;

export async function enqueue(p: EnquiryPayload) {
  const q = await load<EnquiryPayload[]>(KEYS.queue, []);
  if (!q.some((x) => x.clientId === p.clientId)) q.push(p);
  await save(KEYS.queue, q);
}

export async function queueSize() {
  return (await load<EnquiryPayload[]>(KEYS.queue, [])).length;
}

/** Tries to send everything in the queue. Returns how many were sent. */
export async function flushQueue(): Promise<number> {
  if (flushing) return 0;
  flushing = true;
  let sent = 0;
  try {
    const q = await load<EnquiryPayload[]>(KEYS.queue, []);
    const left: EnquiryPayload[] = [];
    for (const p of q) {
      try {
        await api.submitEnquiry(p);
        sent++;
      } catch (e) {
        // "invalid" will never succeed; drop it. Anything else (offline, server busy): keep for later.
        if (!(e instanceof ApiError && e.code === 'invalid')) left.push(p);
      }
    }
    await save(KEYS.queue, left);
  } finally {
    flushing = false;
  }
  return sent;
}
