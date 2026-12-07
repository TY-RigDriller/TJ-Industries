import type { Features, SiteSettings } from './types';

/**
 * Paste your Apps Script web app URL here (it ends with /exec).
 * It can also be changed later inside the app: Owner panel > Settings > Backend URL.
 * The website uses the same URL in website/config.js.
 */
export const DEFAULT_BACKEND_URL = '';

export const COMPANY = {
  name: 'TJ Industries',
  phone: '+91 94434 23792',
  whatsapp: '919443423792',
  email: 'tjindustries_1993@yahoo.com',
  websiteUrl: 'https://tjindustries.in',
};

export const DEFAULT_TEMPLATE =
  'Hello {name}, this is your monthly update from TJ Industries. We are available for new work and maintenance. Reply to this message to book or get a quote.';

export const DEFAULT_FEATURES: Features = {
  about: true,
  reviews: true,
  beforeAfter: true,
  quote: true,
  map: true,
  arabic: true,
  profilePdf: false,
  faq: true,
  privacy: true,
};

/** Shown until the backend answers for the first time (and when offline with no saved copy). */
export const FALLBACK_SETTINGS: SiteSettings = {
  tagline: 'Reliable work, delivered on time.',
  sub: 'Tell us what you need. We reply with a quote and a schedule.',
  phone: COMPANY.phone,
  whatsapp: COMPANY.whatsapp,
  email: COMPANY.email,
  address: 'Your address, your city',
  mapsQuery: 'TJ Industries',
  about:
    'TJ Industries has delivered dependable industrial and maintenance work since 1993. We quote clearly, keep to the schedule and finish every job properly.',
  features: DEFAULT_FEATURES,
  faq: [],
  reviews: [],
  playUrl: '',
  appStoreUrl: '',
  apkUrl: '',
  profilePdfUrl: '',
};

export const OWNER_LONG_PRESS_MS = 3000;
export const MAX_WRONG_TRIES = 5;
export const LOCKOUT_SECONDS = 60;
export const MAX_PHOTO_BYTES = 3 * 1024 * 1024;
export const MAX_PHOTO_SIDE = 1600;
export const REMINDER_DAYS = 30;
