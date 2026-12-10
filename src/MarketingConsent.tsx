import { useEffect, useState } from 'react';

const storageKey = 'estelux-marketing-consent-v1';
const configuredId = import.meta.env.VITE_META_PIXEL_ID;
const pixelId =
  typeof configuredId === 'string' && /^\d+$/.test(configuredId)
    ? configuredId
    : undefined;
const leadEnabled = import.meta.env.VITE_META_LEAD_ENABLED === 'true';

type Choice = 'accepted' | 'rejected';
type PixelArguments =
  | ['consent', 'grant' | 'revoke']
  | ['init', string]
  | ['trackSingle', string, 'PageView' | 'Lead'];
type Pixel = ((...args: PixelArguments) => void) & {
  callMethod?: (...args: PixelArguments) => void;
  push?: Pixel;
  queue?: PixelArguments[];
  loaded?: boolean;
  version?: string;
};

const browser = window as Window & { fbq?: Pixel; _fbq?: Pixel };
let ownedPixel: Pixel | undefined;
let currentConsent: Choice | null = null;
let consentGrantVersion = 0;
let activeGrantToken: number | null = null;

function readChoice(): Choice | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'accepted' || saved === 'rejected' ? saved : null;
  } catch {
    return null;
  }
}

const ALLOWED_UTM_SOURCES = new Set(['meta', 'facebook', 'fb', 'instagram', 'ig']);
const ALLOWED_UTM_MEDIUMS = new Set([
  'paid',
  'paid_social',
  'cpc',
  'cpm',
  'social',
  'ad',
  'ads',
]);
const ALLOWED_UTM_CAMPAIGNS = new Set(['estelux_de_leads_02', 'estelux-de-leads-02']);
const ALLOWED_ESTELUX_ORIGINS = new Set([
  'https://esteluxclinic.net',
  'https://www.esteluxclinic.net',
]);
const ALLOWED_EXTERNAL_REFERRER_ORIGINS = new Set([
  'https://www.facebook.com',
  'https://m.facebook.com',
  'https://l.facebook.com',
  'https://lm.facebook.com',
  'https://www.instagram.com',
  'https://l.instagram.com',
]);

function hasSensitivePattern(raw: string): boolean {
  if (!raw) return false;
  let decoded: string;
  try {
    decoded = decodeURIComponent(raw.replace(/\+/g, ' '));
  } catch {
    return true;
  }
  const samples = [raw, decoded];
  for (const sample of samples) {
    if (/@|%40/i.test(sample)) return true;
    if (/(?:\+|00)?\d(?:[\s().-]*\d){6,}/.test(sample)) return true;
    if (/(?:https?|mailto|tel|javascript|data):/i.test(sample)) return true;
  }
  return false;
}

function isSafeParamValue(key: string, value: string): boolean {
  if (hasSensitivePattern(value)) return false;
  const lower = value.toLowerCase();
  if (key === 'lang') {
    return lower === 'en' || lower === 'ar';
  }
  if (key === 'utm_source') {
    return ALLOWED_UTM_SOURCES.has(lower);
  }
  if (key === 'utm_medium') {
    return ALLOWED_UTM_MEDIUMS.has(lower);
  }
  if (key === 'utm_campaign') {
    return ALLOWED_UTM_CAMPAIGNS.has(lower);
  }
  return false;
}

function stripUntrustedFbclid(): void {
  let url: URL;
  try {
    url = new URL(window.location.href);
  } catch {
    return;
  }
  const fbclidKeys: string[] = [];
  for (const key of url.searchParams.keys()) {
    if (key.toLowerCase() === 'fbclid') {
      fbclidKeys.push(key);
    }
  }
  if (fbclidKeys.length === 0) return;

  for (const key of fbclidKeys) {
    url.searchParams.delete(key);
  }
  const nextSearch = url.searchParams.toString();
  const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
  try {
    window.history.replaceState(window.history.state, '', nextUrl);
  } catch {
    /* If replaceState fails, isSafePageUrl will still see fbclid and skip tracking. */
  }
}

function isSafePageUrl(href: string): boolean {
  let url: URL;
  try {
    url = new URL(href);
  } catch {
    return false;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return false;
  if (url.username || url.password) return false;
  if (url.pathname !== '/' || url.hash) return false;
  if (/@|%40/i.test(url.search)) return false;
  for (const [key, value] of url.searchParams.entries()) {
    if (key.toLowerCase() === 'fbclid') {
      return false;
    }
    if (!isSafeParamValue(key, value)) {
      return false;
    }
  }
  return true;
}

function isSafeReferrer(referrer: string): boolean {
  if (!referrer) return true;
  let refUrl: URL;
  try {
    refUrl = new URL(referrer);
  } catch {
    return false;
  }
  if (refUrl.username || refUrl.password) return false;
  if (
    refUrl.origin === window.location.origin ||
    ALLOWED_ESTELUX_ORIGINS.has(refUrl.origin)
  ) {
    return isSafePageUrl(referrer);
  }
  if (!ALLOWED_EXTERNAL_REFERRER_ORIGINS.has(refUrl.origin)) return false;
  if (refUrl.port !== '') return false;
  if (refUrl.search || refUrl.hash || referrer.includes('?') || referrer.includes('#')) {
    return false;
  }
  return refUrl.pathname === '/' || refUrl.pathname === '';
}

function prepareSafeTrackingContext(): boolean {
  stripUntrustedFbclid();
  return isSafePageUrl(window.location.href) && isSafeReferrer(document.referrer);
}

function isSafeTrackingContext(): boolean {
  return isSafePageUrl(window.location.href) && isSafeReferrer(document.referrer);
}

function updatePixel(choice: Choice | null) {
  currentConsent = choice;
  if (choice !== 'accepted') {
    activeGrantToken = null;
    if (ownedPixel) {
      try {
        ownedPixel('consent', 'revoke');
      } catch {
        /* Ignore SDK errors during revoke. */
      }
    }
    return;
  }

  if (activeGrantToken === null) {
    consentGrantVersion += 1;
    activeGrantToken = consentGrantVersion;
  }

  if (ownedPixel) {
    if (!prepareSafeTrackingContext()) return;
    try {
      ownedPixel('consent', 'grant');
    } catch {
      /* Ignore SDK errors during grant. */
    }
    return;
  }

  // An existing Pixel means another integration owns it. Avoid adding a second.
  if (!pixelId || browser.fbq || !prepareSafeTrackingContext()) return;

  const fbq: Pixel = (...args) => {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue?.push(args);
  };
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  ownedPixel = browser.fbq = browser._fbq = fbq;
  fbq('consent', 'grant');
  fbq('init', pixelId);
  fbq('trackSingle', pixelId, 'PageView');

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);
}

export function captureLeadConsentToken(): number | null {
  if (
    !pixelId ||
    !ownedPixel ||
    activeGrantToken === null ||
    currentConsent !== 'accepted' ||
    readChoice() !== 'accepted' ||
    !isSafeTrackingContext()
  ) {
    return null;
  }
  return activeGrantToken;
}

export function trackConfirmedLead(consentToken: number | null): boolean {
  if (
    !leadEnabled ||
    !pixelId ||
    consentToken === null ||
    activeGrantToken === null ||
    activeGrantToken !== consentToken ||
    !ownedPixel ||
    currentConsent !== 'accepted' ||
    readChoice() !== 'accepted' ||
    !prepareSafeTrackingContext()
  ) {
    return false;
  }
  ownedPixel('trackSingle', pixelId, 'Lead');
  return true;
}

export default function MarketingConsent({ isRTL }: { isRTL: boolean }) {
  const [choice, setChoice] = useState<Choice | null>(readChoice);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    updatePixel(choice);
  }, [choice]);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === storageKey || event.key === null) setChoice(readChoice());
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);

  if (!pixelId) return null;

  const select = (value: Choice) => {
    try {
      localStorage.setItem(storageKey, value);
    } catch {
      /* Use this page's choice. */
    }
    setChoice(value);
    setShowSettings(false);
  };

  return (
    <>
      <button
        type="button"
        className="underline underline-offset-4 hover:text-[#32241F] cursor-pointer"
        onClick={() => setShowSettings(true)}
      >
        {isRTL ? 'إعدادات التتبّع' : 'Tracking settings'}
      </button>
      {(!choice || showSettings) && (
        <section
          aria-labelledby="estelux-tracking-title"
          className="fixed inset-x-4 bottom-24 z-50 mx-auto max-w-lg rounded-xl border border-stone-300 bg-white p-4 text-start text-stone-900 shadow-lg sm:bottom-20"
        >
          <h2 id="estelux-tracking-title" className="font-bold">
            {isRTL ? 'قياس الإعلانات اختياري' : 'Optional ads measurement'}
          </h2>
          <p className="my-2 text-sm">
            {isRTL
              ? 'يمكنك السماح لشركة Meta بقياس زيارتك. يعمل نموذج الاستشارة أيضاً إذا رفضت.'
              : 'You can allow Meta to measure your visit. The consultation form works if you decline.'}
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded border border-stone-500 px-3 py-2 cursor-pointer"
              onClick={() => select('rejected')}
            >
              {isRTL ? 'رفض' : 'Decline'}
            </button>
            <button
              type="button"
              className="rounded border border-stone-500 px-3 py-2 cursor-pointer"
              onClick={() => select('accepted')}
            >
              {isRTL ? 'سماح' : 'Allow'}
            </button>
          </div>
        </section>
      )}
    </>
  );
}
