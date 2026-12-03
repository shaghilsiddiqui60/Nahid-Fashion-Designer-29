import type { Offer } from '../types/store';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount || 0));
}

export function sanitizeUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    return '';
  }
  return '';
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '') || `item-${Date.now()}`;
}

export function isOfferExpired(offer: Offer): boolean {
  if (!offer.endDate) return false;
  const end = Date.parse(offer.endDate);
  if (Number.isNaN(end)) return false;
  return Date.now() > end;
}

export function isOfferStarted(offer: Offer): boolean {
  if (!offer.startDate) return true;
  const start = Date.parse(offer.startDate);
  if (Number.isNaN(start)) return true;
  return Date.now() >= start;
}

export function isOfferActiveNow(offer: Offer): boolean {
  if (!offer.isActive) return false;
  if (isOfferExpired(offer)) return false;
  if (!isOfferStarted(offer)) return false;
  if (offer.usageLimit > 0 && offer.usedCount >= offer.usageLimit) return false;
  return true;
}

export function formatDateShort(value: unknown): string {
  if (!value) return '—';
  if (typeof value === 'string') {
    const d = new Date(value);
    return Number.isNaN(d.getTime())
      ? value
      : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  if (typeof value === 'object' && value !== null && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
    return (value as { toDate: () => Date })
      .toDate()
      .toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }
  return '—';
}
