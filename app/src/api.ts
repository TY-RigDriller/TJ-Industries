import type { Customer, Enquiry, EnquiryPayload, OwnerSettings, Photo, Service, Site, SiteSettings, Faq, Review, Features } from './types';

export type ErrorCode =
  | 'not_configured'
  | 'network'
  | 'timeout'
  | 'server_error'
  | 'bad_reply'
  | 'wrong_pin'
  | 'locked'
  | 'invalid'
  | 'not_found'
  | 'unsupported_type'
  | 'too_large'
  | 'not_set_up'
  | string;

export class ApiError extends Error {
  code: ErrorCode;
  retryAfter?: number;
  constructor(code: ErrorCode, message: string, retryAfter?: number) {
    super(message);
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

let backendUrl = '';
let ownerPin = '';

export function setBackendUrl(url: string) {
  backendUrl = url.trim();
}
export function getBackendUrl() {
  return backendUrl;
}
export function setOwnerPin(pin: string) {
  ownerPin = pin;
}

type Json = Record<string, unknown>;

async function call<T>(action: string, params: Json = {}, timeoutMs = 30000, url = backendUrl): Promise<T> {
  if (!url) {
    throw new ApiError('not_configured', 'The app is not connected to the backend yet. Hold the TJ logo for 3 seconds to connect it (see the setup guide, step B).');
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    // text/plain keeps this a "simple" request, which Apps Script accepts from any origin.
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...params }),
      signal: ctrl.signal,
    });
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    throw new ApiError(
      aborted ? 'timeout' : 'network',
      aborted ? 'The server took too long to answer. Check your internet and try again.' : 'No internet connection. Connect to the internet and try again.',
    );
  } finally {
    clearTimeout(timer);
  }
  let json: Json;
  try {
    json = (await res.json()) as Json;
  } catch {
    throw new ApiError(
      'bad_reply',
      'The server sent an unexpected reply. Check that the backend URL ends with /exec and the web app access is set to "Anyone".',
    );
  }
  if (!json.ok) {
    throw new ApiError(String(json.error || 'server_error'), String(json.message || 'Server error. Please try again.'), json.retryAfter as number | undefined);
  }
  return json as T;
}

const owner = <T>(action: string, params: Json = {}, timeoutMs?: number) => call<T>(action, { ...params, pin: ownerPin }, timeoutMs);

/* ---------- public ---------- */

export const api = {
  getSite: () => call<Site>('getSite', {}, 20000),
  testUrl: (url: string) => call<Site>('getSite', {}, 20000, url.trim()),
  submitEnquiry: (p: EnquiryPayload) => call<{ id: string }>('submitEnquiry', p as unknown as Json),

  /* ---------- owner (pin checked on the server) ---------- */

  login: (pin: string) => call<{ unread: number }>('login', { pin }),
  getEnquiries: () => owner<{ enquiries: Enquiry[]; unread: number }>('getEnquiries'),
  markRead: (id: string, read = true) => owner<{ unread: number }>('markRead', { id, read }),
  deleteEnquiry: (id: string) => owner<{ unread: number }>('deleteEnquiry', { id }),
  addEnquiry: (p: Omit<EnquiryPayload, 'clientId' | 'type'>) => owner<{ id: string }>('addEnquiry', p),

  getCustomers: () => owner<{ customers: Customer[]; template: string }>('getCustomers'),
  addCustomer: (c: { name: string; phone: string; email: string }) => owner<{}>('addCustomer', c),
  removeCustomer: (phone: string) => owner<{}>('removeCustomer', { phone }),
  markReminded: (phones: string[]) => owner<{ at: number }>('markReminded', { phones }),
  saveTemplate: (template: string) => owner<{}>('saveTemplate', { template }),

  uploadPhoto: (name: string, mimeType: string, data: string) => owner<{ photo: Photo }>('uploadPhoto', { name, mimeType, data }, 120000),
  deletePhotos: (ids: string[]) => owner<{}>('deletePhotos', { ids }),
  addProject: (p: { title: string; description: string; photoIds: string[]; beforeAfter: boolean }) => owner<{ id: string }>('addProject', p),
  updateProject: (p: { id: string; title: string; description: string; photoIds: string[]; beforeAfter: boolean }) => owner<{}>('updateProject', p),
  deleteProject: (id: string, confirmPin: string) => owner<{}>('deleteProject', { id, confirmPin }),

  saveServices: (services: Service[]) => owner<{ services: Service[] }>('saveServices', { services }),
  saveContent: (c: Partial<Omit<SiteSettings, 'faq' | 'reviews' | 'features'>> & { ownerEmail?: string; faq?: Faq[]; reviews?: Review[]; features?: Features }) =>
    owner<{ settings: OwnerSettings }>('saveContent', c),
  getOwnerSettings: () => owner<{ settings: OwnerSettings }>('getOwnerSettings'),
  changePin: (newPin: string) => owner<{}>('changePin', { newPin }),
  registerDevice: (p: { token: string; platform: string; deviceName: string; enabled: boolean }) => owner<{ enabled: boolean }>('registerDevice', p),
};
