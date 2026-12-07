export type Photo = { id: string; url: string; thumb: string };

export type Project = {
  id: string;
  title: string;
  description: string;
  photos: Photo[];
  beforeAfter: boolean;
  createdAt: number;
  updatedAt: number;
};

export type Service = { title: string; description: string };
export type Faq = { q: string; a: string };
export type Review = { name: string; text: string; rating: number };

export type Features = {
  about: boolean;
  reviews: boolean;
  beforeAfter: boolean;
  quote: boolean;
  map: boolean;
  arabic: boolean;
  profilePdf: boolean;
  faq: boolean;
  privacy: boolean;
};

export type SiteSettings = {
  tagline: string;
  sub: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
  mapsQuery: string;
  about: string;
  features: Features;
  faq: Faq[];
  reviews: Review[];
  playUrl: string;
  appStoreUrl: string;
  apkUrl: string;
  profilePdfUrl: string;
};

export type OwnerSettings = SiteSettings & { ownerEmail: string; reminderTemplate: string };

export type Site = { settings: SiteSettings; services: Service[]; projects: Project[] };

export type Enquiry = {
  id: string;
  createdAt: number;
  name: string;
  phone: string;
  email: string;
  message: string;
  optin: boolean;
  read: boolean;
  source: string;
  type: 'enquiry' | 'quote';
};

export type Customer = {
  phone: string;
  name: string;
  email: string;
  source: 'enquiry' | 'manual' | string;
  createdAt: number;
  lastReminded: number;
};

export type EnquiryPayload = {
  name: string;
  phone: string;
  email: string;
  message: string;
  optin: boolean;
  type: 'enquiry' | 'quote';
  clientId: string;
};
