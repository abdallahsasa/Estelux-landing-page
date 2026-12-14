import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  BedDouble,
  Car,
  CheckCircle2,
  ChevronDown,
  ExternalLink,
  HeartHandshake,
  Languages,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Stethoscope,
  X,
} from 'lucide-react';
import { createLead, type LeadRecord } from './api/leadsApi';
import MarketingConsent from './MarketingConsent';
import { GERMAN_COUNTRY_OPTIONS, normalizePhoneForCountry } from './phoneUtils';

const WHATSAPP_DISPLAY = '+90 555 056 55 52';
const WHATSAPP_RAW = '905550565552';
const INSTAGRAM_URL = 'https://www.instagram.com/estelux_tr';
const FACEBOOK_URL = 'https://www.facebook.com/esteluxtr';

const GERMAN_WHATSAPP_MESSAGE =
  'Hallo EsteLux-Team, ich interessiere mich für eine kostenlose Beratung zu Zahnimplantaten in Istanbul. Könnten Sie mir bitte weitere Informationen geben?';

const GERMAN_WHATSAPP_URL = `https://wa.me/${WHATSAPP_RAW}?text=${encodeURIComponent(
  GERMAN_WHATSAPP_MESSAGE
)}`;

const DENTAL_SERVICE_VALUE = 'dental';

const TIMELINE_OPTIONS = [
  { value: '', label: 'Noch nicht festgelegt' },
  { value: 'soon', label: 'So bald wie möglich' },
  { value: '1-3-months', label: 'In 1–3 Monaten' },
  { value: '3-6-months', label: 'In 3–6 Monaten' },
  { value: 'researching', label: 'Ich informiere mich zunächst' },
] as const;

const FAQ_ITEMS = [
  {
    q: 'Wie läuft die erste Beratung zu Zahnimplantaten ab?',
    a: 'Nach Ihrer unverbindlichen Anfrage meldet sich das EsteLux-Team per WhatsApp oder telefonisch bei Ihnen. Gemeinsam besprechen wir Ihre Fragen, mögliche Behandlungsoptionen und welche Unterlagen – etwa ein aktuelles Röntgenbild – für eine erste Einschätzung hilfreich sein können.',
  },
  {
    q: 'Warum wird auf dieser Seite kein Pauschalpreis genannt?',
    a: 'Der Aufwand einer Implantatbehandlung hängt von Ihrer individuellen Zahnsituation ab – unter anderem von der Anzahl der benötigten Implantate, der Beschaffenheit des Kieferknochens und der gewünschten Versorgung. Eine seriöse Einschätzung erfolgt deshalb erst nach persönlicher Beratung.',
  },
  {
    q: 'Wie viele Reisen nach Istanbul sind in der Regel erforderlich?',
    a: 'Implantatbehandlungen werden häufig in zwei Phasen geplant: dem Einsetzen der Implantate sowie der späteren Versorgung mit dem endgültigen Zahnersatz nach der Einheilphase. Ob und wie viele Aufenthalte in Ihrem Fall sinnvoll sind, klärt das zahnärztliche Team im persönlichen Gespräch.',
  },
  {
    q: 'Wie unterstützt EsteLux bei der Reise- und Terminplanung?',
    a: 'Auf Wunsch unterstützt das Koordinationsteam bei der Terminabstimmung, organisiert private Transfers zwischen Flughafen, Hotel und Klinik und hilft bei der Hotelbuchung in Istanbul.',
  },
  {
    q: 'Wie ist die Nachsorge nach der Rückkehr nach Deutschland geregelt?',
    a: 'Sie erhalten klare schriftliche Hinweise zur Pflege und Nachsorge nach der Behandlung. Auch nach Ihrer Rückkehr bleibt Ihre persönliche Ansprechperson bei EsteLux für Rückfragen erreichbar.',
  },
  {
    q: 'Ist meine Beratungsanfrage verbindlich?',
    a: 'Nein. Das Absenden des Formulars ist vollständig unverbindlich und dient ausschließlich der persönlichen Beratung zu Ihren Fragen rund um Zahnimplantate.',
  },
] as const;

interface GermanImplantPageProps {
  onNavigateLanguage: (targetLang: 'en' | 'ar') => void;
  onLeadCreated?: (lead: LeadRecord) => void;
}

export function GermanImplantPage({
  onNavigateLanguage,
  onLeadCreated,
}: GermanImplantPageProps) {
  const firstNameRef = useRef<HTMLInputElement>(null);
  const formCardRef = useRef<HTMLDivElement>(null);
  const submittingRef = useRef(false);

  const [firstName, setFirstName] = useState('');
  const [countryCode, setCountryCode] = useState('+49');
  const [phoneInput, setPhoneInput] = useState('');
  const [countryOfResidence, setCountryOfResidence] = useState('Germany');
  const [serviceValue, setServiceValue] = useState(DENTAL_SERVICE_VALUE);
  const [contactConsent, setContactConsent] = useState(false);

  // Collapsible optional fields
  const [showOptional, setShowOptional] = useState(false);
  const [email, setEmail] = useState('');
  const [timeline, setTimeline] = useState('');
  const [arrivalDate, setArrivalDate] = useState('');
  const [message, setMessage] = useState('');

  // Form state
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedLead, setSubmittedLead] = useState<LeadRecord | null>(null);

  // UI state
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [formInView, setFormInView] = useState(true);

  useEffect(() => {
    document.documentElement.lang = 'de';
    document.documentElement.dir = 'ltr';
    document.title = 'Zahnimplantate in Istanbul | Kostenlose Beratung – ESTELUX';
  }, []);

  useEffect(() => {
    const el = formCardRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        setFormInView(Boolean(entries[0]?.isIntersecting));
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && privacyOpen) setPrivacyOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [privacyOpen]);

  const scrollToForm = () => {
    const el = document.getElementById('beratung-formular');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setTimeout(() => {
        firstNameRef.current?.focus({ preventScroll: true });
      }, 420);
    }
  };

  const handleCountryCodeChange = (nextCode: string) => {
    setCountryCode(nextCode);
    const matched = GERMAN_COUNTRY_OPTIONS.find((c) => c.code === nextCode);
    if (matched) {
      setCountryOfResidence(matched.backendCountry);
    }
    if (errors.phone) {
      setErrors((prev) => ({ ...prev, phone: '' }));
    }
  };

  const handleServiceChange = (nextService: string) => {
    setServiceValue(nextService);
    if (errors.service) {
      setErrors((prev) => ({ ...prev, service: '' }));
    }
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (!firstName.trim()) {
      nextErrors.firstName = 'Bitte geben Sie Ihren Vornamen ein.';
    }
    const normalized = normalizePhoneForCountry(countryCode, phoneInput);
    if (!normalized.valid) {
      nextErrors.phone =
        'Bitte geben Sie eine gültige Telefon- oder WhatsApp-Nummer ein (z. B. 0170 1234567).';
    }
    if (!serviceValue) {
      nextErrors.service = 'Bitte wählen Sie eine Behandlung aus.';
    }
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      nextErrors.email = 'Bitte geben Sie eine gültige E-Mail-Adresse ein.';
    }
    if (!contactConsent) {
      nextErrors.consent =
        'Bitte stimmen Sie der Kontaktaufnahme per WhatsApp oder Telefon zu.';
    }
    setErrors(nextErrors);
    return { ok: Object.keys(nextErrors).length === 0, normalized };
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current) return;

    const { ok, normalized } = validate();
    if (!ok) return;

    submittingRef.current = true;
    setSubmitting(true);
    setErrors((prev) => {
      if (!prev.submit) return prev;
      const next = { ...prev };
      delete next.submit;
      return next;
    });

    try {
      const savedLead = await createLead({
        fullName: firstName.trim(),
        countryCode: normalized.countryCode,
        phone: normalized.nationalNumber,
        country: countryOfResidence || 'Germany',
        email: email.trim(),
        serviceValue,
        timeline: timeline || undefined,
        arrivalDate: arrivalDate.trim() || undefined,
        message: message.trim(),
        langSubmitted: 'de',
      });

      setSubmittedLead(savedLead);
      if (onLeadCreated) onLeadCreated(savedLead);

      setFirstName('');
      setPhoneInput('');
      setEmail('');
      setTimeline('');
      setArrivalDate('');
      setMessage('');
      setContactConsent(false);
    } catch {
      setErrors((prev) => ({
        ...prev,
        submit:
          'Ihre Anfrage konnte gerade nicht gesendet werden. Bitte versuchen Sie es erneut oder schreiben Sie uns direkt per WhatsApp.',
      }));
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const fieldClass = (hasError: boolean) =>
    `w-full min-h-[48px] px-3.5 rounded-xl border text-base text-[#32241F] bg-[#FFFCFA] placeholder:text-[#8E7C75] transition-colors focus:outline-none focus:bg-white focus:border-[#884838] focus:ring-2 focus:ring-[#884838]/20 ${
      hasError ? 'border-red-600' : 'border-[#DEC9BF]'
    }`;

  return (
    <div
      id="top"
      className="min-h-screen bg-[#FFFCFA] text-[#32241F] font-['Montserrat',system-ui,sans-serif] pb-24 sm:pb-0"
    >
      {/* Compact Sticky Header — fits cleanly down to 320px */}
      <header className="sticky top-0 z-40 bg-[#FCF9F7]/95 backdrop-blur-md border-b border-[#E8C9C1]">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 h-[64px] sm:h-[72px] flex items-center justify-between gap-2">
          <a
            href="#top"
            aria-label="ESTELUX Startseite"
            className="inline-flex items-center gap-2 min-w-0 shrink focus:outline-none"
          >
            <div className="bg-white rounded-xl px-1.5 py-1 border border-[#E8C9C1] flex items-center justify-center shrink-0">
              <img
                src="/estelux-emblem.png"
                alt="ESTELUX Istanbul"
                width={38}
                height={30}
                decoding="async"
                className="h-7 sm:h-8 w-auto object-contain block"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="text-sm sm:text-base font-extrabold tracking-[0.2em] text-[#9E5B4B] leading-none">
                ESTELUX
              </span>
              <span className="hidden sm:block text-[11px] font-medium text-[#6B504A] mt-0.5 truncate">
                Zahnmedizin · Istanbul
              </span>
            </div>
          </a>

          <nav
            aria-label="Seitennavigation"
            className="hidden lg:flex items-center gap-6 text-[13px] font-semibold text-[#3B2A26]"
          >
            <a href="#beratung" className="hover:text-[#884838] transition-colors py-1">
              Beratung
            </a>
            <a href="#planung" className="hover:text-[#884838] transition-colors py-1">
              Planung
            </a>
            <a href="#kosten" className="hover:text-[#884838] transition-colors py-1">
              Kostenfaktoren
            </a>
            <a href="#reise-nachsorge" className="hover:text-[#884838] transition-colors py-1">
              Reise &amp; Nachsorge
            </a>
            <a href="#faq" className="hover:text-[#884838] transition-colors py-1">
              FAQ
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div
              className="inline-flex items-center rounded-xl border border-[#DDB0A5] bg-white p-0.5 text-xs font-bold"
              aria-label="Sprachauswahl"
            >
              <span
                aria-current="page"
                className="px-2 py-2 min-h-[40px] inline-flex items-center rounded-lg bg-[#884838] text-white"
              >
                DE
              </span>
              <a
                href="/?lang=en"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLanguage('en');
                }}
                className="px-2 py-2 min-h-[40px] inline-flex items-center rounded-lg text-[#4A3F3B] hover:text-[#884838]"
              >
                EN
              </a>
              <a
                href="/?lang=ar"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateLanguage('ar');
                }}
                className="px-2 py-2 min-h-[40px] inline-flex items-center rounded-lg text-[#4A3F3B] hover:text-[#884838]"
              >
                AR
              </a>
            </div>

            <a
              href={GERMAN_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Über WhatsApp kontaktieren"
              className="inline-flex items-center justify-center gap-1.5 min-h-[44px] min-w-[44px] px-2.5 sm:px-3.5 rounded-xl bg-[#157A3E] hover:bg-[#106231] text-white text-xs font-bold transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">WhatsApp</span>
            </a>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION 1: COMPACT MOBILE-FIRST HERO + FORM IMMEDIATELY VISIBLE */}
        <section
          aria-labelledby="de-hero-heading"
          className="bg-gradient-to-b from-[#F7EEEA] via-[#FAF3EF] to-[#FFFCFA] border-b border-[#EADBD3]"
        >
          <div className="max-w-[1160px] mx-auto px-3 sm:px-6 py-4 sm:py-10 lg:py-12">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-9 items-start">
              {/* Compact Hero Copy Column */}
              <div className="lg:col-span-6 space-y-3 sm:space-y-4">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#884838]">
                  ESTELUX · Zahnmedizin in Istanbul
                </p>

                <h1
                  id="de-hero-heading"
                  className="font-editorial text-[1.75rem] sm:text-4xl lg:text-[2.85rem] font-semibold text-[#32241F] leading-[1.12] tracking-tight"
                >
                  Zahnimplantate in Istanbul
                </h1>

                <p className="text-[15px] sm:text-lg font-semibold text-[#884838] leading-snug">
                  Persönliche Beratung für Ihre individuelle Behandlungsplanung
                </p>

                <p className="text-sm sm:text-[15px] text-[#5C4943] leading-relaxed">
                  Erfahren Sie mehr über mögliche Behandlungskosten, die Anzahl der erforderlichen
                  Reisen und die Nachsorge. Das EsteLux-Team beantwortet Ihre Fragen in einem
                  persönlichen Beratungsgespräch.
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={scrollToForm}
                    className="min-h-[46px] px-5 rounded-xl bg-[#884838] hover:bg-[#6A382D] text-white font-bold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 shadow-sm transition-colors cursor-pointer"
                  >
                    <span>Kostenlose Beratung anfordern</span>
                    <ArrowDown className="w-4 h-4 shrink-0" />
                  </button>

                  <a
                    href={GERMAN_WHATSAPP_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[46px] px-4 rounded-xl border border-[#157A3E] bg-white hover:bg-[#F1F8F4] text-[#157A3E] font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    <span>Über WhatsApp kontaktieren</span>
                  </a>
                </div>

                {/* Desktop-only Approved Dental Photo (kept out of mobile above-the-fold so form starts <= 844px) */}
                <div className="hidden lg:block pt-3">
                  <div className="rounded-2xl overflow-hidden border border-[#EADBD3] bg-white shadow-sm">
                    <img
                      src="/case-dental-hollywood.webp"
                      alt="Zahnmedizinische Versorgung bei ESTELUX in Istanbul"
                      width={760}
                      height={420}
                      loading="eager"
                      decoding="async"
                      className="w-full h-[220px] object-cover block"
                    />
                  </div>
                </div>
              </div>

              {/* Consultation Form Card — directly after compact hero on mobile */}
              <div className="lg:col-span-6">
                <div
                  id="beratung-formular"
                  ref={formCardRef}
                  className="bg-white rounded-2xl sm:rounded-3xl border border-[#EADBD3] shadow-[0_18px_44px_-18px_rgba(86,46,34,0.18)] p-4 sm:p-7 scroll-mt-20"
                >
                  <div className="mb-3.5 sm:mb-4">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F7EEEA] border border-[#EADBD3] text-[11px] font-bold text-[#884838] mb-2">
                      <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                      <span>Ausgewählte Behandlung: Zahnimplantate &amp; Zahnmedizin</span>
                    </div>
                    <h2
                      id="de-form-heading"
                      className="font-editorial text-xl sm:text-2xl font-semibold text-[#32241F]"
                    >
                      Kostenlose Beratung anfordern
                    </h2>
                    <p className="mt-1 text-xs sm:text-sm text-[#5C4943] leading-relaxed">
                      Hinterlassen Sie Ihre Kontaktdaten. Das EsteLux-Team meldet sich bei Ihnen per
                      WhatsApp, um Ihre Fragen zu beantworten.
                    </p>
                  </div>

                  {submittedLead ? (
                    <div
                      role="status"
                      aria-live="polite"
                      className="p-4 sm:p-5 rounded-2xl bg-[#F4FAF6] border border-[#BFE3CC] space-y-3.5"
                    >
                      <div className="flex items-start gap-2.5 text-[#0F6934] font-bold text-sm sm:text-base">
                        <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                        <span>
                          Vielen Dank für Ihre Anfrage! Das EsteLux-Team wird sich über WhatsApp
                          bei Ihnen melden.
                        </span>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
                        <a
                          href={GERMAN_WHATSAPP_URL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="min-h-[44px] px-4 rounded-xl bg-[#157A3E] hover:bg-[#106231] text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors"
                        >
                          <MessageCircle className="w-4 h-4 shrink-0" />
                          <span>Über WhatsApp kontaktieren</span>
                          <ExternalLink className="w-3.5 h-3.5 opacity-80 shrink-0" />
                        </a>

                        <button
                          type="button"
                          onClick={() => setSubmittedLead(null)}
                          className="min-h-[44px] px-3 text-xs font-bold text-[#884838] underline underline-offset-4 cursor-pointer"
                        >
                          Weitere Anfrage senden
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
                      {/* 1. Vorname */}
                      <div>
                        <label
                          htmlFor="de-first-name"
                          className="block text-xs font-bold text-[#32241F] mb-1"
                        >
                          Vorname <span className="text-[#B27262]">*</span>
                        </label>
                        <input
                          ref={firstNameRef}
                          id="de-first-name"
                          name="firstName"
                          type="text"
                          autoComplete="given-name"
                          required
                          value={firstName}
                          onChange={(e) => {
                            setFirstName(e.target.value);
                            if (errors.firstName) {
                              setErrors((prev) => ({ ...prev, firstName: '' }));
                            }
                          }}
                          placeholder="Ihr Vorname"
                          className={fieldClass(Boolean(errors.firstName))}
                        />
                        {errors.firstName && (
                          <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
                            {errors.firstName}
                          </p>
                        )}
                      </div>

                      {/* 2. WhatsApp- oder Telefonnummer mit Ländervorwahl (+49 Standard) */}
                      <div>
                        <label
                          htmlFor="de-phone"
                          className="block text-xs font-bold text-[#32241F] mb-1"
                        >
                          WhatsApp- oder Telefonnummer <span className="text-[#B27262]">*</span>
                        </label>
                        <div className="flex gap-2" dir="ltr">
                          <select
                            id="de-country-code"
                            name="countryCode"
                            aria-label="Ländervorwahl"
                            value={countryCode}
                            onChange={(e) => handleCountryCodeChange(e.target.value)}
                            className="w-[104px] shrink-0 min-h-[48px] px-2 rounded-xl border border-[#DEC9BF] bg-[#FBF5F2] text-base font-semibold text-[#32241F] focus:outline-none focus:border-[#884838] focus:ring-2 focus:ring-[#884838]/20"
                          >
                            {GERMAN_COUNTRY_OPTIONS.map((c) => (
                              <option key={c.id} value={c.code}>
                                {c.flag} {c.code}
                              </option>
                            ))}
                          </select>
                          <input
                            id="de-phone"
                            name="phone"
                            type="tel"
                            inputMode="tel"
                            autoComplete="tel-national"
                            required
                            value={phoneInput}
                            onChange={(e) => {
                              setPhoneInput(e.target.value);
                              if (errors.phone) {
                                setErrors((prev) => ({ ...prev, phone: '' }));
                              }
                            }}
                            placeholder="z. B. 0170 1234567"
                            className={`${fieldClass(Boolean(errors.phone))} flex-1 min-w-0`}
                          />
                        </div>
                        {errors.phone && (
                          <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
                            {errors.phone}
                          </p>
                        )}
                      </div>

                      {/* Collapsible Optional Fields */}
                      <div className="border-t border-[#EFE4DD] pt-2">
                        <button
                          type="button"
                          aria-expanded={showOptional}
                          aria-controls="de-optional-fields"
                          onClick={() => setShowOptional((prev) => !prev)}
                          className="w-full min-h-[44px] flex items-center justify-between text-xs font-bold text-[#884838] hover:text-[#6A382D] cursor-pointer"
                        >
                          <span>Weitere Angaben hinzufügen (optional)</span>
                          <ChevronDown
                            className={`w-4 h-4 shrink-0 transition-transform ${
                              showOptional ? 'rotate-180' : ''
                            }`}
                          />
                        </button>

                        {showOptional && (
                          <div id="de-optional-fields" className="pt-2 space-y-3">
                            <div>
                              <label
                                htmlFor="de-country"
                                className="block text-xs font-bold text-[#32241F] mb-1"
                              >
                                Wohnsitzland
                              </label>
                              <select
                                id="de-country"
                                name="country"
                                value={countryOfResidence}
                                onChange={(e) => setCountryOfResidence(e.target.value)}
                                className={fieldClass(false)}
                              >
                                {GERMAN_COUNTRY_OPTIONS.map((c) => (
                                  <option key={c.id} value={c.backendCountry}>
                                    {c.label}
                                  </option>
                                ))}
                                <option value="Other">Anderes Land</option>
                              </select>
                            </div>

                            <div>
                              <label
                                htmlFor="de-service"
                                className="block text-xs font-bold text-[#32241F] mb-1"
                              >
                                Behandlung (vorausgewählt)
                              </label>
                              <select
                                id="de-service"
                                name="serviceValue"
                                value={serviceValue}
                                onChange={(e) => handleServiceChange(e.target.value)}
                                className={fieldClass(Boolean(errors.service))}
                              >
                                <option value="dental">
                                  Zahnimplantate &amp; Zahnmedizin
                                </option>
                              </select>
                              {errors.service && (
                                <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
                                  {errors.service}
                                </p>
                              )}
                            </div>

                            <div>
                              <label
                                htmlFor="de-email"
                                className="block text-xs font-bold text-[#32241F] mb-1"
                              >
                                E-Mail-Adresse (optional)
                              </label>
                              <input
                                id="de-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                value={email}
                                onChange={(e) => {
                                  setEmail(e.target.value);
                                  if (errors.email) {
                                    setErrors((prev) => ({ ...prev, email: '' }));
                                  }
                                }}
                                placeholder="name@beispiel.de"
                                className={fieldClass(Boolean(errors.email))}
                              />
                              {errors.email && (
                                <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
                                  {errors.email}
                                </p>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                              <div>
                                <label
                                  htmlFor="de-timeline"
                                  className="block text-xs font-bold text-[#32241F] mb-1"
                                >
                                  Reisezeitraum (optional)
                                </label>
                                <select
                                  id="de-timeline"
                                  name="timeline"
                                  value={timeline}
                                  onChange={(e) => setTimeline(e.target.value)}
                                  className={fieldClass(false)}
                                >
                                  {TIMELINE_OPTIONS.map((opt) => (
                                    <option key={opt.value || 'unset'} value={opt.value}>
                                      {opt.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <label
                                  htmlFor="de-arrival"
                                  className="block text-xs font-bold text-[#32241F] mb-1"
                                >
                                  Mögliches Anreisedatum (optional)
                                </label>
                                <input
                                  id="de-arrival"
                                  name="arrivalDate"
                                  type="date"
                                  value={arrivalDate}
                                  onChange={(e) => setArrivalDate(e.target.value)}
                                  className={fieldClass(false)}
                                />
                              </div>
                            </div>

                            <div>
                              <label
                                htmlFor="de-message"
                                className="block text-xs font-bold text-[#32241F] mb-1"
                              >
                                Fragen oder Hinweise zur Behandlung (optional)
                              </label>
                              <textarea
                                id="de-message"
                                name="message"
                                rows={3}
                                value={message}
                                onChange={(e) => setMessage(e.target.value)}
                                placeholder="Teilen Sie uns bei Bedarf Ihre Fragen zu Zahnimplantaten oder zur Reiseplanung mit..."
                                className="w-full p-3 rounded-xl border border-[#DEC9BF] text-base text-[#32241F] bg-[#FFFCFA] placeholder:text-[#8E7C75] focus:outline-none focus:bg-white focus:border-[#884838] focus:ring-2 focus:ring-[#884838]/20"
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* 3. Contact Consent (unchecked by default, separate from marketing consent) */}
                      <div>
                        <label
                          htmlFor="de-contact-consent"
                          className="flex items-start gap-3 min-h-[44px] py-1 text-xs sm:text-[13px] text-[#4A3F3B] leading-snug cursor-pointer"
                        >
                          <input
                            id="de-contact-consent"
                            name="contactConsent"
                            type="checkbox"
                            checked={contactConsent}
                            onChange={(e) => {
                              setContactConsent(e.target.checked);
                              if (errors.consent) {
                                setErrors((prev) => ({ ...prev, consent: '' }));
                              }
                            }}
                            className="mt-0.5 h-5 w-5 accent-[#884838] shrink-0 cursor-pointer"
                          />
                          <span>
                            Ich bin damit einverstanden, dass EsteLux mich bezüglich meiner Anfrage
                            per WhatsApp oder telefonisch kontaktiert.{' '}
                            <span className="text-[#B27262]">*</span>
                          </span>
                        </label>
                        {errors.consent && (
                          <p role="alert" className="mt-1 text-xs font-semibold text-red-700">
                            {errors.consent}
                          </p>
                        )}
                      </div>

                      {errors.submit && (
                        <p
                          role="alert"
                          className="text-xs text-red-800 bg-red-50 border border-red-200 rounded-xl px-3 py-2.5 flex items-start gap-2 font-semibold"
                        >
                          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                          <span>{errors.submit}</span>
                        </p>
                      )}

                      {/* 4. Submit Button */}
                      <button
                        type="submit"
                        disabled={submitting}
                        className="w-full min-h-[48px] px-5 rounded-xl bg-[#884838] hover:bg-[#6A382D] disabled:opacity-60 text-white font-bold text-base shadow-sm transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Anfrage wird gesendet...</span>
                          </>
                        ) : (
                          <span>Beratung anfordern</span>
                        )}
                      </button>

                      <p className="text-[11px] text-[#69554E] text-center leading-relaxed">
                        Unverbindlich &amp; vertraulich. Informationen zum Umgang mit Ihren Daten
                        finden Sie in unserem{' '}
                        <button
                          type="button"
                          onClick={() => setPrivacyOpen(true)}
                          className="underline underline-offset-2 text-[#884838] font-semibold cursor-pointer"
                        >
                          Datenschutzhinweis
                        </button>
                        .
                      </p>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: BERATUNG & INDIVIDUELLE BEHANDLUNGSPLANUNG */}
        <section id="beratung" className="max-w-[1160px] mx-auto px-3 sm:px-6 py-10 sm:py-14">
          <div className="max-w-2xl mb-7">
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
              Zahnmedizinische Beratung
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#32241F] mt-1.5">
              Persönliche Beratung &amp; individuelle Behandlungsplanung
            </h2>
            <p className="mt-2.5 text-sm sm:text-[15px] text-[#5C4943] leading-relaxed">
              Jede Implantatversorgung beginnt mit einer sorgfältigen Bestandsaufnahme. Unser
              zahnmedizinisches Team nimmt sich Zeit, Ihre Ausgangssituation, Ihre Wünsche und
              medizinisch sinnvolle Optionen verständlich mit Ihnen zu besprechen.
            </p>
          </div>

          <div id="planung" className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            <article className="bg-white rounded-2xl border border-[#EADBD3] p-5 space-y-2">
              <h3 className="text-base font-bold text-[#32241F]">
                1. Erste Einschätzung &amp; Gespräch
              </h3>
              <p className="text-sm text-[#5C4943] leading-relaxed">
                In einem unverbindlichen Beratungsgespräch klären wir Ihre Fragen zu Zahnimplantaten,
                möglichem Ablauf und benötigten Unterlagen wie vorhandenen Röntgenaufnahmen.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#EADBD3] p-5 space-y-2">
              <h3 className="text-base font-bold text-[#32241F]">
                2. Funktion, Biss &amp; Ästhetik
              </h3>
              <p className="text-sm text-[#5C4943] leading-relaxed">
                Die Behandlungsplanung berücksichtigt das Zusammenspiel von Kieferknochen,
                Bisslage, Kaufunktion im Alltag sowie ein harmonisches Erscheinungsbild im Gesicht.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#EADBD3] p-5 space-y-2">
              <h3 className="text-base font-bold text-[#32241F]">
                3. Transparente Vorbereitung
              </h3>
              <p className="text-sm text-[#5C4943] leading-relaxed">
                Vor einer Entscheidung erhalten Sie einen verständlichen Überblick über die
                vorgesehenen Behandlungsschritte, den zeitlichen Rahmen und die Nachsorge.
              </p>
            </article>
          </div>

          {/* Approved Dental Photography Strip */}
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <figure className="rounded-2xl overflow-hidden border border-[#EADBD3] bg-white">
              <img
                src="/case-dental-hollywood.webp"
                alt="Zahnmedizinische Versorgung bei ESTELUX – Beispiel 1"
                width={640}
                height={420}
                loading="lazy"
                decoding="async"
                className="w-full h-44 sm:h-48 object-cover block"
              />
            </figure>
            <figure className="rounded-2xl overflow-hidden border border-[#EADBD3] bg-white">
              <img
                src="/case-dental-cosmetic-1.webp"
                alt="Zahnmedizinische Versorgung bei ESTELUX – Beispiel 2"
                width={640}
                height={420}
                loading="lazy"
                decoding="async"
                className="w-full h-44 sm:h-48 object-cover block"
              />
            </figure>
            <figure className="rounded-2xl overflow-hidden border border-[#EADBD3] bg-white">
              <img
                src="/case-dental-cosmetic-2.webp"
                alt="Zahnmedizinische Versorgung bei ESTELUX – Beispiel 3"
                width={640}
                height={420}
                loading="lazy"
                decoding="async"
                className="w-full h-44 sm:h-48 object-cover block"
              />
            </figure>
          </div>
        </section>

        {/* SECTION 3: KOSTENFAKTOREN */}
        <section
          id="kosten"
          className="bg-[#FAF3EF]/70 border-y border-[#EADBD3] py-10 sm:py-14"
        >
          <div className="max-w-[1160px] mx-auto px-3 sm:px-6">
            <div className="max-w-2xl mb-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
                Transparente Orientierung
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#32241F] mt-1.5">
                Welche Faktoren beeinflussen die Kosten von Zahnimplantaten?
              </h2>
              <p className="mt-2.5 text-sm sm:text-[15px] text-[#5C4943] leading-relaxed">
                Da jede zahnmedizinische Ausgangslage individuell ist, können seriöse Angaben zu den
                voraussichtlichen Kosten erst im Rahmen einer persönlichen Behandlungsplanung
                erfolgen. Typischerweise spielen folgende Faktoren eine Rolle:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  title: 'Anzahl der Implantate',
                  desc: 'Ob ein einzelner Zahn ersetzt wird oder mehrere Zähne bzw. ein ganzer Kiefer versorgt werden.',
                },
                {
                  title: 'Knochensituation & Vorbehandlung',
                  desc: 'Ob der Kieferknochen ausreichend stabil ist oder vorbereitende Maßnahmen sinnvoll sind.',
                },
                {
                  title: 'Art des Zahnersatzes',
                  desc: 'Die Auswahl der prothetischen Versorgung, beispielsweise Kronen aus Zirkon oder Keramik.',
                },
                {
                  title: 'Diagnostik & Behandlungsumfang',
                  desc: 'Erforderliche bildgebende Diagnostik sowie der individuelle zeitliche und zahnärztliche Aufwand.',
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="bg-white rounded-2xl border border-[#EADBD3] p-5 space-y-1.5"
                >
                  <h3 className="text-sm sm:text-base font-bold text-[#32241F]">{item.title}</h3>
                  <p className="text-sm text-[#5C4943] leading-relaxed">{item.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 4: REISEPLANUNG & NACHSORGE */}
        <section
          id="reise-nachsorge"
          className="max-w-[1160px] mx-auto px-3 sm:px-6 py-10 sm:py-14 space-y-10"
        >
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <article className="bg-white rounded-2xl border border-[#EADBD3] p-5 sm:p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
                Aufenthalt &amp; Organisation
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#32241F]">
                Anzahl der Reisen &amp; Reiseplanung
              </h2>
              <p className="text-sm sm:text-[15px] text-[#5C4943] leading-relaxed">
                Eine Implantatversorgung gliedert sich in der Regel in das chirurgische Einsetzen
                der Implantate und – nach der individuellen Einheilphase – das Anpassen und
                Einsetzen des endgültigen Zahnersatzes. Im Beratungsgespräch erfahren Sie, wie viele
                Aufenthalte in Istanbul für Ihre Situation sinnvoll sind und wie sich die Termine
                planen lassen.
              </p>
            </article>

            <article className="bg-white rounded-2xl border border-[#EADBD3] p-5 sm:p-6 space-y-3">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
                Langfristige Begleitung
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#32241F]">
                Nachsorge auch nach der Rückkehr
              </h2>
              <p className="text-sm sm:text-[15px] text-[#5C4943] leading-relaxed">
                Nach Abschluss Ihres Aufenthalts erhalten Sie verständliche Hinweise zur
                Mundhygiene, Heilungsphase und Nachkontrolle. Unser Koordinationsteam bleibt auch
                nach Ihrer Rückkehr nach Deutschland als Ansprechpartner für Rückfragen erreichbar.
              </p>
            </article>
          </div>

          {/* SECTION 5: VERIFIED CLINIC CREDENTIALS & PATIENT COORDINATION */}
          <div className="bg-[#FAF3EF]/80 rounded-2xl sm:rounded-3xl border border-[#EADBD3] p-5 sm:p-7">
            <div className="max-w-2xl mb-5">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
                Über ESTELUX in Istanbul
              </p>
              <h2 className="font-editorial text-2xl font-semibold text-[#32241F] mt-1">
                Strukturierte Begleitung vor Ort in Istanbul
              </h2>
              <p className="mt-2 text-sm text-[#5C4943] leading-relaxed">
                Bei EsteLux stehen Ihre Gesundheit, eine klare Kommunikation und eine nachvollziehbare
                Behandlungsplanung im Mittelpunkt. Unser Team begleitet internationale Patientinnen
                und Patienten von der ersten Beratung bis zur Nachbetreuung.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {[
                {
                  Icon: Languages,
                  title: 'Persönliche Koordination',
                  desc: 'Begleitung bei Diagnostik, Terminplanung und Verständigung vor Ort.',
                },
                {
                  Icon: Car,
                  title: 'Private Transfers',
                  desc: 'Tür-zu-Tür-Transfer zwischen Flughafen, Hotel und Klinik in Istanbul.',
                },
                {
                  Icon: BedDouble,
                  title: 'Unterkunft auf Wunsch',
                  desc: 'Unterstützung bei der Hotelbuchung in Kliniknähe auf Anfrage.',
                },
                {
                  Icon: HeartHandshake,
                  title: 'Betreuung nach der Abreise',
                  desc: 'Ansprechpartner für Fragen auch nach Ihrer Rückkehr nach Hause.',
                },
              ].map(({ Icon, title, desc }) => (
                <div
                  key={title}
                  className="bg-white rounded-xl border border-[#EADBD3] p-4 space-y-1.5"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#F7EEEA] text-[#884838] grid place-items-center">
                    <Icon className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#32241F]">{title}</h3>
                  <p className="text-xs sm:text-sm text-[#5C4943] leading-relaxed">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 6: FAQ */}
        <section id="faq" className="bg-[#FAF3EF]/60 border-t border-[#EADBD3] py-10 sm:py-14">
          <div className="max-w-[880px] mx-auto px-3 sm:px-6">
            <div className="mb-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#884838]">
                Häufige Fragen
              </p>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#32241F] mt-1.5">
                Häufig gestellte Fragen zu Zahnimplantaten in Istanbul
              </h2>
            </div>

            <div className="space-y-2.5">
              {FAQ_ITEMS.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={item.q}
                    className="bg-white rounded-2xl border border-[#EADBD3] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full min-h-[52px] px-4 sm:px-5 py-3.5 text-left flex items-center justify-between gap-3 font-bold text-sm sm:text-[15px] text-[#32241F] hover:bg-[#FCF9F7] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`w-4 h-4 shrink-0 text-[#884838] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen && (
                      <div className="px-4 sm:px-5 pb-4 text-sm text-[#5C4943] leading-relaxed border-t border-[#F4EAE4] pt-3">
                        {item.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Bottom CTA */}
            <div className="mt-8 bg-white rounded-2xl border border-[#EADBD3] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="font-editorial text-xl font-semibold text-[#32241F]">
                  Haben Sie weitere Fragen zu Ihrer Behandlung?
                </h3>
                <p className="text-sm text-[#5C4943] mt-1">
                  Fordern Sie Ihre unverbindliche Beratung an oder schreiben Sie uns per WhatsApp.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={scrollToForm}
                  className="min-h-[46px] px-5 rounded-xl bg-[#884838] hover:bg-[#6A382D] text-white font-bold text-sm cursor-pointer"
                >
                  Kostenlose Beratung anfordern
                </button>
                <a
                  href={GERMAN_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[46px] px-4 rounded-xl bg-[#157A3E] hover:bg-[#106231] text-white font-bold text-sm inline-flex items-center justify-center gap-2"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Über WhatsApp kontaktieren</span>
                </a>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-[#FCF9F7] border-t border-[#EADBD3] py-8">
        <div className="max-w-[1160px] mx-auto px-3 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#5C4943]">
          <div className="flex items-center gap-3">
            <img
              src="/estelux-emblem.png"
              alt="ESTELUX"
              width={36}
              height={28}
              className="h-7 w-auto object-contain"
            />
            <div>
              <p className="font-bold text-[#32241F]">ESTELUX · Istanbul, Türkei</p>
              <p className="text-[#69554E]">
                © {new Date().getFullYear()} ESTELUX. Alle Rechte vorbehalten.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a
              href={GERMAN_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 font-semibold text-[#32241F] hover:text-[#884838] min-h-[44px]"
            >
              <Phone className="w-3.5 h-3.5 text-[#884838]" />
              <span>WhatsApp:</span>
              <span dir="ltr">{WHATSAPP_DISPLAY}</span>
            </a>

            <a
              href={INSTAGRAM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#884838] min-h-[44px] inline-flex items-center"
            >
              Instagram
            </a>

            <a
              href={FACEBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-[#884838] min-h-[44px] inline-flex items-center"
            >
              Facebook
            </a>

            <button
              type="button"
              onClick={() => setPrivacyOpen(true)}
              className="underline underline-offset-4 hover:text-[#32241F] min-h-[44px] inline-flex items-center cursor-pointer"
            >
              Datenschutzhinweis
            </button>

            <MarketingConsent isRTL={false} locale="de" />
          </div>
        </div>
      </footer>

      {/* Sticky Mobile CTA Bar — automatically hidden when consultation form is in view */}
      {!formInView && (
        <div
          aria-label="Schnellzugriff Beratung"
          className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5D6CE] px-3 py-2 flex items-center gap-2 shadow-[0_-8px_24px_-12px_rgba(50,36,31,0.18)]"
        >
          <button
            type="button"
            onClick={scrollToForm}
            className="flex-1 min-h-[44px] px-3 rounded-xl bg-[#884838] hover:bg-[#6A382D] text-white font-bold text-xs inline-flex items-center justify-center cursor-pointer"
          >
            Kostenlose Beratung anfordern
          </button>
          <a
            href={GERMAN_WHATSAPP_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Über WhatsApp kontaktieren"
            className="min-h-[44px] px-3.5 rounded-xl bg-[#157A3E] hover:bg-[#106231] text-white font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span>WhatsApp</span>
          </a>
        </div>
      )}

      {/* German Privacy Notice Modal */}
      {privacyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="de-privacy-title"
          onClick={() => setPrivacyOpen(false)}
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-w-lg w-full rounded-2xl bg-white p-5 sm:p-6 space-y-3 border border-[#E5D6CE] shadow-xl max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#884838] shrink-0" />
                <h2 id="de-privacy-title" className="font-bold text-lg text-[#32241F]">
                  Datenschutz &amp; Vertraulichkeit
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                aria-label="Schließen"
                className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-lg hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#4A3F3B] leading-relaxed">
              EsteLux behandelt Ihre persönlichen Angaben und Anfragen streng vertraulich. Die über
              das Beratungsformular übermittelten Daten werden ausschließlich von unserem
              medizinischen Koordinationsteam zur Bearbeitung Ihrer Beratungsanfrage genutzt und
              nicht an unbefugte Dritte weitergegeben.
            </p>
            <p className="text-sm text-[#4A3F3B] leading-relaxed">
              Wenn Sie die optionale Kontaktaufnahme über WhatsApp nutzen, gelten ergänzend die
              Datenschutzbestimmungen von WhatsApp. Sie können Ihre Einwilligung zur Kontaktaufnahme
              jederzeit widerrufen.
            </p>
            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setPrivacyOpen(false)}
                className="min-h-[44px] px-4 rounded-xl bg-[#32241F] text-white text-xs font-bold cursor-pointer"
              >
                Schließen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default GermanImplantPage;
