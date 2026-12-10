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

function readChoice(): Choice | null {
  try {
    const saved = localStorage.getItem(storageKey);
    return saved === 'accepted' || saved === 'rejected' ? saved : null;
  } catch {
    return null;
  }
}

function isSafeLandingUrl(): boolean {
  const url = new URL(window.location.href);
  if (url.pathname !== '/' || url.hash) return false;
  for (const key of url.searchParams.keys()) {
    if (!/^(lang|fbclid|utm_(source|medium|campaign|id|content|term))$/.test(key)) {
      return false;
    }
  }
  return true;
}

function updatePixel(choice: Choice | null) {
  currentConsent = choice;
  if (ownedPixel) {
    ownedPixel('consent', choice === 'accepted' ? 'grant' : 'revoke');
    return;
  }
  // An existing Pixel means another integration owns it. Avoid adding a second.
  if (!pixelId || choice !== 'accepted' || browser.fbq || !isSafeLandingUrl()) return;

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

export function hasActiveMarketingConsent(): boolean {
  return Boolean(
    pixelId &&
      ownedPixel &&
      currentConsent === 'accepted' &&
      readChoice() === 'accepted' &&
      isSafeLandingUrl()
  );
}

export function trackConfirmedLead(hadConsentBeforeSubmit: boolean): boolean {
  if (
    !leadEnabled ||
    !pixelId ||
    !hadConsentBeforeSubmit ||
    !ownedPixel ||
    currentConsent !== 'accepted' ||
    readChoice() !== 'accepted' ||
    !isSafeLandingUrl()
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
