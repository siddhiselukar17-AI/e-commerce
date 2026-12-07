/**
 * Public website business details — the ONE place to edit garage information.
 *
 * Only details that already exist in this codebase are filled in. Every contact
 * field is intentionally left empty so no fake information is ever published:
 * the landing page hides any field that is empty, and the enquiry form uses
 * WhatsApp first, then email, whichever is configured.
 *
 * Phone / WhatsApp numbers: digits with country code, no "+" or spaces,
 * e.g. "919876543210" for an Indian number.
 */

export interface BusinessLocation {
  /** Short label, e.g. "Shop A" */
  name: string;
  /** City / area shown on the site */
  city: string;
  /** Full street address (optional) */
  address?: string;
  /** Google Maps share link (optional) */
  mapUrl?: string;
  /** Location-specific phone (optional, same format as below) */
  phone?: string;
}

export interface BusinessConfig {
  name: string;
  tagline: string;
  /** Short intro used in the hero and About section */
  intro: string;
  about: string[];
  phone: string;
  whatsapp: string;
  email: string;
  /** e.g. "Mon–Sat, 9:30 AM – 8:00 PM" */
  hours: string;
  locations: BusinessLocation[];
  social: {
    facebook?: string;
    instagram?: string;
    youtube?: string;
    x?: string;
  };
}

export const business: BusinessConfig = {
  name: 'Mauli Car World',
  tagline: 'Trusted Cars. Better Tomorrow.',
  intro:
    'Car servicing, repairs and genuine automobile accessories — handled by a team that treats every vehicle like its own.',
  about: [
    'Mauli Car World is an automobile garage and accessories store serving car owners across our locations.',
    'From routine servicing to repairs and accessory fitment, we combine skilled workmanship with quality parts so you can drive with confidence.',
  ],

  // ---- Contact details: fill these in before publishing ----
  phone: '',
  whatsapp: '',
  email: '',
  hours: '',

  // Shop locations already used by the CRM (see ShopSelection.tsx).
  locations: [
    { name: 'Shop A', city: 'Beed' },
    { name: 'Shop B', city: 'Chhatrapati Sambhaji Nagar' },
  ],

  // Add full profile URLs to show social icons in the footer.
  social: {},
};

/** Formats a stored number like "919876543210" as "+91 98765 43210" for display. */
export function formatPhone(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return `+91 ${d.slice(2, 7)} ${d.slice(7)}`;
  return d ? `+${d}` : '';
}

/** The live CRM: serves the public product feed and staff login. Override with VITE_CRM_URL. */
export const crmUrl = (import.meta.env.VITE_CRM_URL || 'https://crm.maulicardecor.com').replace(/\/$/, '');
