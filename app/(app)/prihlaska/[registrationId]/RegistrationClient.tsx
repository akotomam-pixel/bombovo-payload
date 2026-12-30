"use client";

import { useState, useEffect, useRef } from "react";
import posthog from "posthog-js";
import { usePrihlaskaTracking } from "@/lib/tabory2027/prihlaskaTracking";

declare global {
  interface Window {
    ecotrack: (...args: unknown[]) => void
    dataLayer: Record<string, unknown>[]
  }
}
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { BOOKED_STORAGE_KEY, CODE_STORAGE_KEY, CODE_USED_MESSAGE, isPersonalCode, normalizeCode } from "@/lib/popup/config";

interface Props {
  campName: string;
  campLocation: string;
  dateStart: string;
  dateEnd: string;
  originalPrice: string;
  discountedPrice: string;
  registrationId: string;
  profisTerminId: number | null;
  id_ZajezdHotel: number | null;
  campAge?: string | null;
  info?: CheckoutInfo | null;
}

// What the new prihláška shows for a 2027 camp (lib/tabory2027/checkout.json + the term)
export type CheckoutInfo = {
  tint: string;
  star: string | null;
  rating: string | null;
  photos: string[];
  nights: number;
  pool: boolean;
  reviews: { name: string; text: string }[];
};

// The same 7 Google review screenshots on every camp's prihláška
const GOOGLE_REVIEWS = [
  { src: '/images/checkout/google-iveta-greskova.png', alt: 'Recenzia na Google od Ivety Greškovej, 5 z 5 hviezdičiek: Prvýkrát bol syn na vašom tábore a jediné slovo, ktoré vystihuje najlepšie jeho zážitky bolo ÚŽASNÝ tábor…' },
  { src: '/images/checkout/google-lubka-balogova.png', alt: 'Recenzia na Google od Lubky Balogovej, 5 z 5 hviezdičiek: Naša dcéra išla prvý krát a nechcela nakoľko sa bála co bude keďže išla sama medzi cudzie deti… Po návrate bola usmiata spokojná a nasla si množstvo nových kamarátov.' },
  { src: '/images/checkout/google-lucia-davidikova.png', alt: 'Recenzia na Google od Lucie Dávidíkovej, 5 z 5 hviezdičiek: Tento tábor syn navštevuje už 7 rokov a sme nadmieru spokojní so všetkými službami…' },
  { src: '/images/checkout/google-michal-chrenko.png', alt: 'Recenzia na Google od Michala Chrenka, 5 z 5 hviezdičiek: Malý si tábor veľmi užil, až sa mu nechcelo s nami odísť späť…' },
  { src: '/images/checkout/google-jozef-vysoky.png', alt: 'Recenzia na Google od Jozefa Vysokého, 5 z 5 hviezdičiek: Absolútne perfektný tábor. 13-ročný syn tam bol prvýkrát a hneď po odchode vyhlásil, že na budúci rok príde opäť…' },
  { src: '/images/checkout/google-radka-kurova.png', alt: 'Recenzia na Google od Radky Kůrovej, 5 z 5 hviezdičiek: Moje deti chodia do Bombova uz viac ako 5 rokov. Vždy sa vrátia plné zážitkov. Tábor považujem za kreatívny, spoľahlivý a absolútne bezpečný.' },
  { src: '/images/checkout/google-mariana-hudecova.png', alt: 'Recenzia na Google od Mariany Hudecovej, 5 z 5 hviezdičiek: Moja dcéra chodí do tábora ako v zime, tak aj v lete. Je veľmi spokojná a vždy sa teší do ďalšieho…' },
];

export default function RegistrationClient({
  campName,
  campLocation,
  dateStart,
  dateEnd,
  originalPrice,
  discountedPrice,
  registrationId,
  profisTerminId,
  id_ZajezdHotel,
  campAge,
  info,
}: Props) {
  const [formData, setFormData] = useState({
    // Informácie zákonného zástupcu
    parentFirstName: "",
    parentLastName: "",
    street: "",
    streetNumber: "",
    city: "",
    zip: "",
    phone: "",
    email: "",

    // Informácie dieťaťa
    childFirstName: "",
    childLastName: "",
    birthDate: "",

    // Intolerancie
    hasIntolerance: "nie",
    intoleranceDetails: "",

    // Ostatné
    roomWith: "",
    tshirtSize: "",
    discountCode: "",

    // Adresa dieťaťa 1
    childStreet: "",
    childStreetNumber: "",
    childCity: "",
    childZip: "",

    // Druhé dieťa
    hasSecondChild: false,
    childFirstName2: "",
    childLastName2: "",
    birthDate2: "",
    childStreet2: "",
    childStreetNumber2: "",
    childCity2: "",
    childZip2: "",
    hasIntolerance2: "nie",
    intoleranceDetails2: "",
    roomWith2: "",
    tshirtSize2: "",

    // Checkboxy
    insurance: false,
    newsletter: false,
    photoConsent: "ano",
    gdprConsent: false,

    // Platba
    paymentMethod: "zaloha",

    // Ostatné informácie
    additionalInfo: "",
  });

  const [isSubmitted, setIsSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Unfinished prihláška → Ecomail list "Nedokončené prihlášky" (/api/prihlaska-unfinished).
  // Saved once a valid email is typed, and again with whatever else is filled
  // in when the parent leaves the page. order/complete removes them when they finish.
  const unfinishedSent = useRef('');
  const saveUnfinished = (leaving = false) => {
    const email = formData.email.trim();
    if (isSubmitted || isSubmitting || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return;
    const body = JSON.stringify({
      email,
      parentFirstName: formData.parentFirstName,
      parentLastName: formData.parentLastName,
      phone: formData.phone,
      childFirstName: formData.childFirstName,
      campName,
      termin: `${dateStart} – ${dateEnd}`,
      url: window.location.origin + window.location.pathname,
    });
    if (body === unfinishedSent.current) return;
    unfinishedSent.current = body;
    fetch('/api/prihlaska-unfinished', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: leaving,
    }).catch(() => {});
  };
  // Failed prihláška where the parent is told to contact us → instant alert email
  // to bombovo@bombovo.sk (/api/prihlaska-failed). Once per camp per visit.
  const failAlertSent = useRef(false);
  const alertFailed = (reason: 'chyba' | 'skoro' | 'vypredany', error?: string) => {
    if (failAlertSent.current) return;
    failAlertSent.current = true;
    const child = (first: string, last: string, birth: string) =>
      [first, last].join(' ').trim() + (birth ? ` (nar. ${birth})` : '');
    fetch('/api/prihlaska-failed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        reason,
        error,
        campName,
        termin: `${dateStart} – ${dateEnd}`,
        url: window.location.origin + window.location.pathname,
        parentFirstName: formData.parentFirstName,
        parentLastName: formData.parentLastName,
        email: formData.email.trim(),
        phone: formData.phone,
        child1: child(formData.childFirstName, formData.childLastName, formData.birthDate),
        child2: formData.hasSecondChild ? child(formData.childFirstName2, formData.childLastName2, formData.birthDate2) : '',
      }),
    }).catch(() => {});
  };
  const saveUnfinishedRef = useRef(saveUnfinished);
  saveUnfinishedRef.current = saveUnfinished;

  useEffect(() => {
    const t = setTimeout(() => saveUnfinishedRef.current(), 1500);
    return () => clearTimeout(t);
  }, [formData.email]);

  useEffect(() => {
    const onLeave = () => saveUnfinishedRef.current(true);
    const onHidden = () => { if (document.visibilityState === 'hidden') onLeave(); };
    window.addEventListener('pagehide', onLeave);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      window.removeEventListener('pagehide', onLeave);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, []);

  // Jump to the top only after the success box has replaced the form. Scrolling
  // before that re-render let the shrinking page cut the smooth scroll short,
  // which on tall screens left people looking at the footer.
  useEffect(() => {
    if (!isSubmitted) return;
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    });
  }, [isSubmitted]);
  const [tshirtSizes, setTshirtSizes] = useState<{ id: number; nazev: string }[]>([]);

  // PostHog: every step of this prihláška (field names only, never what is typed)
  const tr = usePrihlaskaTracking({
    campName, dateStart, dateEnd, price: discountedPrice, originalPrice, registrationId, profisTerminId,
  });

  const [discountStatus, setDiscountStatus] = useState<'idle' | 'applying' | 'applied' | 'error'>('idle');
  const [discountMessage, setDiscountMessage] = useState<string | null>(null);
  // Personal code from the pop-up (BOMBO-XXXXXX); sent with the order so it is used up
  const personalCode = isPersonalCode(formData.discountCode) ? normalizeCode(formData.discountCode) : null;
  const [appliedDiscountParamId, setAppliedDiscountParamId] = useState<number | null>(null);
  const [discountedPriceFromCode, setDiscountedPriceFromCode] = useState<string | null>(null);
  // € taken off per child by the applied code (from Profis's "Sleva" line)
  const [codeOff, setCodeOff] = useState(0);
  const euro = (s: string) => Number(String(s).replace(/[^0-9.,-]/g, '').replace(',', '.')) || 0;
  const fmt = (n: number) => n.toFixed(2) + ' €';

  useEffect(() => {
    if (discountStatus === 'applied' || discountStatus === 'error') tr.discount(discountStatus, discountMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discountStatus]);

  useEffect(() => {
    document.documentElement.style.overflowX = 'hidden';
    return () => { document.documentElement.style.overflowX = ''; };
  }, []);

  useEffect(() => {
    fetch('/api/profitour/tshirt-sizes')
      .then(r => r.json())
      .then(data => { if (Array.isArray(data.sizes)) setTshirtSizes(data.sizes) })
      .catch(() => {}) // silent fail — fallback options shown below
  }, []);

  useEffect(() => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: 'prihlaska_pageview' });
  }, []);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitErrorNode, setSubmitErrorNode] = useState<React.ReactNode>(null);
  const [birthDateError, setBirthDateError] = useState(false);
  const [birthDate2Error, setBirthDate2Error] = useState(false);
  const [birthDateMsg, setBirthDateMsg] = useState<string | null>(null);
  const [birthDate2Msg, setBirthDate2Msg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  useEffect(() => {
    if (submitError && !submitError.startsWith('Niektoré povinné')) tr.error(submitError);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitError]);
  useEffect(() => {
    if (submitErrorNode) tr.error('Termín sa začína veľmi skoro, online prihlásenie nejde');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitErrorNode]);
  useEffect(() => {
    if (birthDateMsg) tr.error(birthDateMsg, ['birthDate']);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthDateMsg]);
  useEffect(() => {
    if (birthDate2Msg) tr.error(birthDate2Msg, ['birthDate2']);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [birthDate2Msg]);
  useEffect(() => {
    // errors that come back from Profis (wrong PSČ, phone, email); not the "please fill in" ones
    for (const [k, m] of Object.entries(fieldErrors)) {
      if (!/^Prosím (vyplňte|zaškrtnite|zadajte správne)/.test(m)) tr.error(m, [k]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fieldErrors]);

  // Split date inputs (DD / MM / YYYY) — avoids the Mac browser date-picker confusion
  const [bd1, setBd1] = useState({ d: '', m: '', y: '' });
  const [bd2, setBd2] = useState({ d: '', m: '', y: '' });
  const d1Ref = useRef<HTMLInputElement>(null);
  const m1Ref = useRef<HTMLInputElement>(null);
  const y1Ref = useRef<HTMLInputElement>(null);
  const d2Ref = useRef<HTMLInputElement>(null);
  const m2Ref = useRef<HTMLInputElement>(null);
  const y2Ref = useRef<HTMLInputElement>(null);

  // Set once the Profis reservation (Objednat) has actually been created, so a
  // customer retrying after a later, non-critical step fails (extras/finalize)
  // can't accidentally create a second real reservation for the same term.
  const orderCreatedRef = useRef(false);

  // Accept 1-2 digit day/month so single-digit entries like "5" still assemble correctly
  const makeDateISO = (d: string, m: string, y: string) =>
    d.length >= 1 && m.length >= 1 && y.length === 4
      ? `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`
      : '';

  // Parse "11-16" or "Pre deti vo veku 11-16 rokov" → { min: 11, max: 16 } (used only for error message text)
  const ageRange = (() => {
    if (!campAge) return null;
    const match = campAge.match(/(\d+)[–\-](\d+)/);
    return match ? { min: Number(match[1]), max: Number(match[2]) } : null;
  })();

  const handleDatePart = (
    part: 'day' | 'month' | 'year',
    rawVal: string,
    parts: { d: string; m: string; y: string },
    setParts: React.Dispatch<React.SetStateAction<{ d: string; m: string; y: string }>>,
    fieldName: 'birthDate' | 'birthDate2',
    dRef: React.RefObject<HTMLInputElement | null>,
    mRef: React.RefObject<HTMLInputElement | null>,
    yRef: React.RefObject<HTMLInputElement | null>,
  ) => {
    const digits = rawVal.replace(/\D/g, '');
    const maxLen = part === 'year' ? 4 : 2;
    const val = digits.slice(0, maxLen);
    const next = part === 'day' ? { ...parts, d: val }
      : part === 'month' ? { ...parts, m: val }
      : { ...parts, y: val };
    setParts(next);
    // Clear any age error from a previous Profis submission when the user edits the date
    if (fieldName === 'birthDate') { setBirthDateError(false); setBirthDateMsg(null); }
    else { setBirthDate2Error(false); setBirthDate2Msg(null); }
    const iso = makeDateISO(next.d, next.m, next.y);
    setFormData(prev => ({ ...prev, [fieldName]: iso }));
    tr.touch(fieldName);
    // Auto-advance focus
    if (part === 'day' && val.length === 2) mRef.current?.focus();
    if (part === 'month' && val.length === 2) yRef.current?.focus();
    // Auto-back on backspace when empty
    if (part === 'month' && val === '' && rawVal === '') dRef.current?.focus();
    if (part === 'year' && val === '' && rawVal === '') mRef.current?.focus();
  };

  const clearFieldError = (name: string) => {
    if (fieldErrors[name]) {
      setFieldErrors(prev => { const next = { ...prev }; delete next[name]; return next; });
    }
  };

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>,
  ) => {
    const { name, value, type } = e.target;
    clearFieldError(name);
    if (type === "checkbox") tr.touch(name, (e.target as HTMLInputElement).checked);
    else if (name === 'tshirtSize' || name === 'tshirtSize2') tr.touch(name, tshirtSizes.find(t => String(t.id) === value)?.nazev ?? value);
    else tr.touch(name, value);
    if (type === "checkbox") {
      setFormData({ ...formData, [name]: (e.target as HTMLInputElement).checked });
    } else {
      setFormData({ ...formData, [name]: value });
    }
  };

  const validateFields = (): boolean => {
    const errors: Record<string, string> = {};
    const req = (field: string, value: string | boolean) => {
      if (!value || (typeof value === 'string' && !value.trim())) errors[field] = 'Prosím vyplňte povinné polia.';
    };
    req('parentFirstName', formData.parentFirstName);
    req('parentLastName', formData.parentLastName);
    req('street', formData.street);
    req('streetNumber', formData.streetNumber);
    req('city', formData.city);
    req('zip', formData.zip);
    if (!errors['zip'] && formData.zip && formData.zip.replace(/\s/g, '').length < 3) {
      errors['zip'] = 'Prosím zadajte správne PSČ.';
    }
    req('phone', formData.phone);
    req('email', formData.email);
    if (!errors['email'] && formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      errors['email'] = 'Zadali ste nesprávnu emailovú adresu.';
    }
    req('childFirstName', formData.childFirstName);
    req('childLastName', formData.childLastName);
    req('birthDate', formData.birthDate);
    req('childStreet', formData.childStreet);
    req('childStreetNumber', formData.childStreetNumber);
    req('childCity', formData.childCity);
    req('childZip', formData.childZip);
    if (!errors['childZip'] && formData.childZip && formData.childZip.replace(/\s/g, '').length < 3) {
      errors['childZip'] = 'Prosím zadajte správne PSČ.';
    }
    if (formData.hasIntolerance === 'ano') req('intoleranceDetails', formData.intoleranceDetails);
    req('tshirtSize', formData.tshirtSize);
    if (!formData.gdprConsent) errors['gdprConsent'] = 'Prosím zaškrtnite všetky povinné polia na vyplnenie prihlášky.';
    if (formData.hasSecondChild) {
      req('childFirstName2', formData.childFirstName2);
      req('childLastName2', formData.childLastName2);
      req('birthDate2', formData.birthDate2);
      req('childStreet2', formData.childStreet2);
      req('childStreetNumber2', formData.childStreetNumber2);
      req('childCity2', formData.childCity2);
      req('childZip2', formData.childZip2);
      if (!errors['childZip2'] && formData.childZip2 && formData.childZip2.replace(/\s/g, '').length < 3) {
        errors['childZip2'] = 'Prosím zadajte správne PSČ.';
      }
      if (formData.hasIntolerance2 === 'ano') req('intoleranceDetails2', formData.intoleranceDetails2);
      req('tshirtSize2', formData.tshirtSize2);
    }
    if (Object.keys(errors).length > 0) {
      tr.validationFailed(Object.keys(errors));
      setFieldErrors(errors);
      setSubmitError('Niektoré povinné polia nie sú vyplnené. Označili sme ich červenou.');
      const firstKey = Object.keys(errors)[0];
      const el = document.getElementById(`field-${firstKey}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    return true;
  };

  const handleApplyDiscount = async (auto?: { kod: string }) => {
    const kod = (auto?.kod ?? formData.discountCode).trim();
    if (!kod || !profisTerminId) return;
    setDiscountStatus('applying');
    setDiscountMessage(null);
    try {
      const discRes = await fetch('/api/profitour/discount', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kod, id_Termin: profisTerminId, ...(isPersonalCode(kod) ? { email: formData.email } : {}) }),
      });
      const discData = await discRes.json();
      // The pop-up filled the code in by itself and it was already used once: wait
      // quietly for the e-mail, the same parent can use it again.
      if (auto && discData.needsEmail) {
        setDiscountStatus('idle');
        return;
      }
      // Not a summer 2027 camp (400) or an unknown code (404): take it out again without a word.
      if (auto && (discRes.status === 400 || discRes.status === 404)) {
        setDiscountStatus('idle');
        setFormData((f) => (f.discountCode === kod ? { ...f, discountCode: '' } : f));
        return;
      }
      if (!discRes.ok || discData.error) {
        setDiscountStatus('error');
        setDiscountMessage(discData.error ?? 'Neplatný zľavový kód.');
        // Expired personal code: say so, but don't leave it in the field, where it would
        // stop the prihláška from being sent.
        if (auto && discRes.status === 410) {
          try { localStorage.removeItem(CODE_STORAGE_KEY); } catch {}
          setFormData((f) => (f.discountCode === kod ? { ...f, discountCode: '' } : f));
        }
        return;
      }
      const paramId: number = discData.id_SkupinaSlevaParametr;
      setAppliedDiscountParamId(paramId);

      // Re-run Kalkulace with the discount param to show the new price
      const birthDates = [
        formData.birthDate,
        ...(formData.hasSecondChild && formData.birthDate2 ? [formData.birthDate2] : []),
      ].filter(Boolean);
      const kalRes = await fetch('/api/profitour/kalkulace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id_Termin: profisTerminId,
          id_ZajezdHotel: id_ZajezdHotel ?? undefined,
          birthDates: birthDates.length ? birthDates : undefined,
          discountParamId: paramId,
        }),
      });
      const kalData = await kalRes.json();
      // Profis gives the discount for one child (with two children it counts it twice)
      const off = Math.abs(Number(kalData.kalkulace?.sleva) || 0);
      setCodeOff(off);
      setDiscountedPriceFromCode(off > 0 ? fmt(euro(discountedPrice) - off) : null);

      setDiscountStatus('applied');
      setDiscountMessage('Zľavový kód bol úspešne uplatnený!');
    } catch {
      setDiscountStatus('error');
      setDiscountMessage('Neplatný zľavový kód.');
    }
  };

  // Code won in the pop-up: fill it in and apply it by itself. Saved in the browser
  // by the pop-up or by the button in the e-mail (?kod=), see lib/popup/loader.ts.
  useEffect(() => {
    let kod = '';
    try {
      kod = new URLSearchParams(window.location.search).get('kod') || localStorage.getItem(CODE_STORAGE_KEY) || '';
    } catch {}
    if (!isPersonalCode(kod)) return;
    kod = normalizeCode(kod);
    try { localStorage.setItem(CODE_STORAGE_KEY, kod); } catch {}
    setFormData((f) => (f.discountCode ? f : { ...f, discountCode: kod }));
    handleApplyDiscount({ kod });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // A code this parent already used once applies as soon as their e-mail is filled in.
  useEffect(() => {
    if (!personalCode || discountStatus === 'applied' || discountStatus === 'applying') return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) return;
    let saved = '';
    try { saved = localStorage.getItem(CODE_STORAGE_KEY) || ''; } catch {}
    if (saved !== personalCode) return;
    const t = setTimeout(() => handleApplyDiscount(), 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [formData.email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A Profis reservation for this session already exists (Objednat succeeded on
    // a prior attempt) — don't create a second one even if that attempt appeared
    // to fail later (e.g. the non-blocking finalize step). Just show success.
    if (orderCreatedRef.current) {
      setIsSubmitted(true);
      return;
    }
    tr.submitClicked();
    setSubmitError(null);
    setSubmitErrorNode(null);
    setBirthDateError(false);
    setBirthDate2Error(false);
    setBirthDateMsg(null);
    setBirthDate2Msg(null);
    if (!validateFields()) return;

    setIsSubmitting(true);

    // One ID per conversion, shared between the client's fbq() call (via GTM's
    // event_id dataLayer variable) and the server-side Meta CAPI Purchase call
    // fired from /api/profitour/order/complete, so Meta dedupes the two events.
    const metaEventId = crypto.randomUUID();

    // Auto-validate discount code inline if entered but not yet applied via Uplatniť
    let effectiveDiscountParamId = appliedDiscountParamId;
    if (formData.discountCode.trim() && discountStatus !== 'applied') {
      try {
        const discRes = await fetch('/api/profitour/discount', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ kod: formData.discountCode.trim(), id_Termin: profisTerminId, ...(personalCode ? { email: formData.email } : {}) }),
        });
        const discData = await discRes.json();
        if (!discRes.ok || discData.error) {
          setDiscountStatus('error');
          setDiscountMessage(discData.error ?? 'Neplatný zľavový kód.');
          document.getElementById('field-discountCode')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setIsSubmitting(false);
          return;
        }
        effectiveDiscountParamId = discData.id_SkupinaSlevaParametr;
        setAppliedDiscountParamId(effectiveDiscountParamId);
        setDiscountStatus('applied');
        setDiscountMessage('Zľavový kód bol úspešne uplatnený!');
      } catch {
        setDiscountStatus('error');
        setDiscountMessage('Neplatný zľavový kód.');
        document.getElementById('field-discountCode')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setIsSubmitting(false);
        return;
      }
    }

    try {
      if (profisTerminId) {
        // ── Build travelers list with full details for Profis contract fields ──
        const cestujici = [
          {
            datumNarozeni: formData.birthDate,
            jmeno: formData.childFirstName,
            prijmeni: formData.childLastName || '-',
            ulice: [formData.childStreet, formData.childStreetNumber].filter(Boolean).join(' '),
            psc: formData.childZip,
            roomWith: formData.roomWith || undefined,
          },
          ...(formData.hasSecondChild && formData.birthDate2
            ? [{
                datumNarozeni: formData.birthDate2,
                jmeno: formData.childFirstName2,
                prijmeni: formData.childLastName2 || '-',
                ulice: [formData.childStreet2, formData.childStreetNumber2].filter(Boolean).join(' '),
                psc: formData.childZip2,
                roomWith: formData.roomWith2 || undefined,
              }]
            : []),
        ];

        // ── Build notes string (child names + all extra fields Profis can't store) ──
        const extras = [
          `Dieťa 1: ${formData.childFirstName} ${formData.childLastName}`.trim(),
          formData.childStreet ? `Adresa dieťaťa 1: ${[formData.childStreet, formData.childStreetNumber].filter(Boolean).join(' ')}, ${formData.childCity} ${formData.childZip}` : '',
          formData.hasSecondChild && (formData.childFirstName2 || formData.childLastName2) ? `Dieťa 2: ${formData.childFirstName2} ${formData.childLastName2}`.trim() : '',
          formData.hasSecondChild && formData.childStreet2 ? `Adresa dieťaťa 2: ${[formData.childStreet2, formData.childStreetNumber2].filter(Boolean).join(' ')}, ${formData.childCity2} ${formData.childZip2}` : '',
          formData.tshirtSize ? `Tričko: ${tshirtSizes.find(s => String(s.id) === formData.tshirtSize)?.nazev ?? formData.tshirtSize}` : '',
          formData.hasSecondChild && formData.tshirtSize2 ? `Tričko 2: ${tshirtSizes.find(s => String(s.id) === formData.tshirtSize2)?.nazev ?? formData.tshirtSize2}` : '',
          formData.roomWith ? `Ubytovať s: ${formData.roomWith}` : '',
          formData.hasIntolerance === 'ano' && formData.intoleranceDetails ? `Intolerancia: ${formData.intoleranceDetails}` : '',
          formData.hasSecondChild && formData.hasIntolerance2 === 'ano' && formData.intoleranceDetails2 ? `Intolerancia 2: ${formData.intoleranceDetails2}` : '',
          formData.hasSecondChild && formData.roomWith2 ? `Ubytovať s 2: ${formData.roomWith2}` : '',
          `Platba: ${formData.paymentMethod === 'zaloha' ? 'záloha 50€' : 'celá suma'}`,
          formData.additionalInfo ? `Poznámka: ${formData.additionalInfo}` : '',
        ].filter(Boolean).join(' | ');

        // ── Step 1: Kalkulace — get id_SkupinaSlevaKombinace ─────────────────
        const birthDates = cestujici.map(c => c.datumNarozeni);
        const kalkulaceRes = await fetch('/api/profitour/kalkulace', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_Termin: profisTerminId,
            id_ZajezdHotel: id_ZajezdHotel ?? undefined,
            birthDates,
            ...(effectiveDiscountParamId ? { discountParamId: effectiveDiscountParamId } : {}),
          }),
        });
        const kalkulaceData = await kalkulaceRes.json();
        if (!kalkulaceRes.ok || kalkulaceData.error) {
          throw new Error(kalkulaceData.error ?? 'Chyba pri výpočte ceny.');
        }
        const id_SkupinaSlevaKombinace = kalkulaceData.kalkulace?.id_SkupinaSlevaKombinace ?? 0;
        // Transport (svoz) IDs, accommodation ID and resolved hotel ID returned from kalkulace
        const svozTamId = kalkulaceData.svozTamId ?? null;
        const svozZpetId = kalkulaceData.svozZpetId ?? null;
        const resolvedHotelId = kalkulaceData.resolvedHotelId ?? id_ZajezdHotel ?? null;
        const id_Ubytovani = kalkulaceData.id_Ubytovani ?? 0;
        const id_TypStrava = kalkulaceData.id_TypStrava ?? 0;

        // ── Step 2: Create order ──────────────────────────────────────────────
        const orderRes = await fetch('/api/profitour/order', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            id_Termin: profisTerminId,
            id_ZajezdHotel: resolvedHotelId ?? undefined,
            id_Ubytovani,
            id_TypStrava,
            id_SkupinaSlevaKombinace,
            ...(effectiveDiscountParamId ? { id_SkupinaSlevaParametr: effectiveDiscountParamId } : {}),
            ...(effectiveDiscountParamId && personalCode ? { osobnyKod: personalCode } : {}),
            svozTamId,
            svozZpetId,
            jmeno: formData.parentFirstName,
            prijmeni: formData.parentLastName || '-',
            email: formData.email,
            telefon: formData.phone,
            ulice: [formData.street, formData.streetNumber].filter(Boolean).join(' '),
            mesto: formData.city,
            psc: formData.zip,
            cestujici,
            insurance: formData.insurance,
            additionalInfo: formData.additionalInfo || undefined,
            poznamka: extras,
            url: typeof window !== 'undefined' ? window.location.href : 'https://bombovo.sk',
          }),
        });
        const orderData = await orderRes.json();

        if (!orderRes.ok || orderData.error) {
          if (orderData.error === 'PSC_NOT_FOUND:parent') {
            setFieldErrors({ zip: 'Prosím skontrolujte si svoje PSČ.' });
            document.getElementById('field-zip')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          if (orderData.error === 'PSC_NOT_FOUND:child0') {
            setFieldErrors({ childZip: 'Prosím skontrolujte si svoje PSČ.' });
            document.getElementById('field-childZip')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          if (orderData.error === 'PSC_NOT_FOUND:child1') {
            setFieldErrors({ childZip2: 'Prosím skontrolujte si svoje PSČ.' });
            document.getElementById('field-childZip2')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          if (orderData.error === 'CODE_USED' || orderData.error === 'CODE_EXPIRED') {
            setAppliedDiscountParamId(null);
            setDiscountedPriceFromCode(null);
            setCodeOff(0);
            setDiscountStatus('error');
            setDiscountMessage(orderData.error === 'CODE_USED' ? CODE_USED_MESSAGE : 'Platnosť tohto kódu vypršala.');
            document.getElementById('field-discountCode')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            return;
          }
          if (orderData.error === 'TERM_FULL') {
            alertFailed('vypredany', orderData.error);
            setSubmitError(`Ľutujeme, tento termín na tábore ${campName} je práve vypredaný. Skúste prosím iný termín, alebo nás kontaktujte na bombovo@bombovo.sk.`);
            return;
          }
          throw new Error(orderData.error ?? 'Chyba pri odosielaní objednávky.');
        }

        // ObjednatResult returns ID, Klic, plus id_Klient + cestujiciIds from ObjednavkaDetail
        const { id_Objednavka, klic, id_Klient, cestujiciIds, cestujiciKlientIds, souhlasKlic, klientEmail } = orderData;

        // The reservation now exists in Profis and occupies a seat. Everything past this
        // point (extras, finalize) is non-blocking — a failure there must never make the
        // customer think the booking didn't happen and resubmit, which would create a
        // second real reservation for the same term.
        orderCreatedRef.current = true;
        try { localStorage.setItem(BOOKED_STORAGE_KEY, String(Date.now())); } catch {}

        // ── Step 3: Extras (t-shirt + intolerances + consents) and finalize ──
        // One request. The server replies right away and does the slow part in the
        // background: saves the extras, then finalizes the order (invoice, contract,
        // email) and syncs Ecomail + Meta. The reservation already exists, so the
        // customer doesn't wait for any of that. Non-blocking — a failure here must
        // never make the customer think the booking didn't happen and resubmit.
        const extraCestujici = (cestujiciIds ?? []).map((id_Cestujici: number, idx: number) => {
          const isFirstChild = idx === 0;
          const intolerance = isFirstChild
            ? (formData.hasIntolerance === 'ano' ? formData.intoleranceDetails : undefined)
            : (formData.hasSecondChild && formData.hasIntolerance2 === 'ano' ? formData.intoleranceDetails2 : undefined);
          const childName = isFirstChild
            ? formData.childFirstName
            : formData.childFirstName2;
          const roomWith = isFirstChild
            ? (formData.roomWith || undefined)
            : (formData.hasSecondChild ? (formData.roomWith2 || undefined) : undefined);
          return {
            id_Cestujici,
            id_KlientCestujici: (cestujiciKlientIds ?? [])[idx] ?? null,
            id_VelikostTricka: isFirstChild
              ? (Number(formData.tshirtSize) || null)
              : (formData.hasSecondChild ? (Number(formData.tshirtSize2) || null) : null),
            zdravotniOmezeni: intolerance || undefined,
            childName: childName || undefined,
            roomWith,
          };
        });

        try {
          const completeRes = await fetch('/api/profitour/order/complete', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            // Let the request finish even if the success screen navigates/closes
            keepalive: true,
            body: JSON.stringify({
              id_Objednavka,
              klic,
              email: formData.email,
              name: `${formData.parentFirstName} ${formData.parentLastName}`.trim(),
              firstName: formData.parentFirstName,
              lastName: formData.parentLastName,
              phone: formData.phone,
              campName,
              childFirstName: formData.childFirstName,
              eventId: metaEventId,
              eventSourceUrl: typeof window !== 'undefined' ? window.location.href : undefined,
              extras: {
                id_Klient: id_Klient ?? null,
                cestujici: extraCestujici,
                gdprOmezeni: formData.additionalInfo || undefined,
                newsletter: formData.gdprConsent || undefined,
                photoConsent: formData.photoConsent || undefined,
                klientEmail: klientEmail ?? undefined,
                souhlasKlic: souhlasKlic ?? undefined,
              },
            }),
          });
          const completeData = await completeRes.json();
          if (!completeData?.success) {
            console.error('[prihlaska] order/complete was not accepted:', completeData?.error, { id_Objednavka });
          }
        } catch (completeErr) {
          console.warn('[prihlaska] order/complete non-blocking error:', completeErr, { id_Objednavka });
        }
      }
      // If profisTerminId is not set yet, the form still submits but without Profis
      // (legacy flow — useful until all camps have profisTerminId populated)

      posthog.identify(formData.email);
      posthog.capture('booking_submitted', tr.submitted({
        second_child: !!formData.hasSecondChild,
        children: formData.hasSecondChild ? 2 : 1,
        insurance: !!formData.insurance,
        discount_code_used: discountStatus === 'applied',
        photo_consent: formData.photoConsent,
        tshirt_size: tshirtSizes.find(t => String(t.id) === formData.tshirtSize)?.nazev ?? formData.tshirtSize,
        food_intolerance: formData.hasIntolerance === 'ano',
      }));

      // Attribution funnel — fire-and-forget, never blocks/breaks a real booking.
      fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'registration_completed', registrationId, campName }),
      }).catch(() => {});

      setIsSubmitted(true);

      setTimeout(() => {
        if (typeof window !== 'undefined') {
          window.dataLayer = window.dataLayer || [];
          window.dataLayer.push({ event: 'prihlaska_submitted', event_id: metaEventId });
        }
      }, 100);

      if (typeof window !== 'undefined' && typeof window.ecotrack === 'function') {
        const cleanPrice = discountedPrice.replace(/[^0-9.]/g, '');
        window.ecotrack('setUserId', formData.email);
        window.ecotrack('addTrans', registrationId, 'Bombovo', cleanPrice, '0', '0', '', '', 'EUR');
        window.ecotrack('addItem', registrationId, registrationId, campName, 'letny-tabor', cleanPrice, '1');
        window.ecotrack('trackTrans');
        const ecmid = new URLSearchParams(window.location.search).get('ecmid') ||
                      document.cookie.match(/ecmid=([^;]+)/)?.[1] ||
                      'priamy';
        if (ecmid !== 'priamy') {
          fetch('https://script.google.com/macros/s/AKfycbxb-uieDsMkLrXZ98LxTKUpjYIE7iCat4uue-YikXYLfuv1f_lEKeKg7Je5JYfOTEeZCQ/exec', {
            method: 'POST',
            body: JSON.stringify({
              name: formData.parentFirstName + ' ' + formData.parentLastName,
              price: cleanPrice + ' EUR',
              ecmid: ecmid
            })
          }).catch(() => {});
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Neznáma chyba. Skúste znova.';
      const isAgeError = msg.includes('nie je možné obsadiť') || msg.includes('Kalkulace.Warning') || msg.includes('vek') || msg.includes('věk');
      const isDateError = msg.includes('cannot be parsed as the type') || msg.includes('DateTime');
      const isPhoneError = msg.includes('Telefon') || msg.includes('telefon') || msg.includes('KlientDataInput.Telefon');
      const isEmailError = msg.includes('Email') || msg.includes('KlientDataInput.Email');
      if (isDateError) {
        const isInvalidDate = (iso: string) => !iso || isNaN(new Date(iso).getTime());
        const child1Bad = isInvalidDate(formData.birthDate);
        const child2Bad = formData.hasSecondChild && isInvalidDate(formData.birthDate2);
        const invalidMsg = 'Nesprávne zadaný dátum narodenia. Skontrolujte prosím zadaný dátum.';
        if (child1Bad || (!child1Bad && !child2Bad)) { setBirthDateError(true); setBirthDateMsg(invalidMsg); }
        if (child2Bad) { setBirthDate2Error(true); setBirthDate2Msg(invalidMsg); }
        const scrollTarget = (child2Bad && !child1Bad)
          ? document.getElementById('birthDate2')
          : document.getElementById('birthDate');
        scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (isAgeError) {
        // Determine which child's date is actually out of range so only that field turns red.
        // Profis is still the sole validator — this is purely for UI highlighting.
        const childAgeOutOfRange = (birthDate: string): boolean => {
          if (!birthDate || !ageRange) return true;
          const birth = new Date(birthDate);
          if (isNaN(birth.getTime())) return true;
          const today = new Date();
          let age = today.getFullYear() - birth.getFullYear();
          const m = today.getMonth() - birth.getMonth();
          if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
          return age < ageRange.min || age > ageRange.max;
        };

        const child1Bad = childAgeOutOfRange(formData.birthDate);
        const child2Bad = formData.hasSecondChild && !!formData.birthDate2 && childAgeOutOfRange(formData.birthDate2);
        const onlyChild2Bad = !child1Bad && child2Bad;
        const onlyChild1Bad = child1Bad && !child2Bad;

        setBirthDateError(!onlyChild2Bad);
        if (formData.hasSecondChild && formData.birthDate2) {
          setBirthDate2Error(!onlyChild1Bad);
        }
        const scrollTarget = onlyChild2Bad
          ? document.getElementById('birthDate2')
          : document.getElementById('birthDate');
        scrollTarget?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (isPhoneError) {
        setFieldErrors({ phone: 'Zadali ste nesprávne číslo.' });
        document.getElementById('field-phone')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (isEmailError) {
        setFieldErrors({ email: 'Zadali ste nesprávnu emailovú adresu.' });
        document.getElementById('field-email')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      } else if (msg.includes('Nelze rezervovat') || msg.includes('TerminOvereniDostupnosti')) {
        // Profis rejects online bookings once a term starts very soon (a lead-time
        // cutoff on their side, unrelated to remaining capacity) — do not tell the
        // customer the camp is full, since it usually isn't.
        alertFailed('skoro', msg);
        setSubmitErrorNode(
          <>
            Tento termín sa začína už veľmi skoro, a online prihlásenie preto nie je možné dokončiť automaticky. Prosím dokončite prihlásenie priamo s nami na{' '}
            <a href="mailto:bombovo@bombovo.sk" className="underline text-blue-600">bombovo@bombovo.sk</a>
            {' '}alebo telefonicky na čísle{' '}
            <a href="tel:+421915774213" className="underline text-blue-600">+421 915 774 213</a>.
          </>
        );
      } else {
        alertFailed('chyba', msg);
        setSubmitError(`Prihlášku na tábor ${campName} momentálne nie je možné odoslať. Prosím kontaktujte nás na emaili bombovo@bombovo.sk alebo na telefónnom čísle +421 915 774 213 a my vám s prihláškou pomôžeme.`);
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const ageErrorMsg = ageRange
    ? `Tento tábor je pre deti vo veku ${ageRange.min}–${ageRange.max} rokov, prosím skontrolujte zadaný dátum narodenia dieťaťa.`
    : 'Prosím skontrolujte zadaný dátum narodenia dieťaťa.';

  const codeApplied = discountStatus === 'applied' && codeOff > 0;
  const priceNow = euro(discountedPrice) - (codeApplied ? codeOff : 0);

  // Free extras shown in the price summary (same for every camp, Matej 15. 12. 2026)
  const TSHIRT = 20, TRIP = 50;
  const orig = euro(originalPrice), disc = euro(discountedPrice);
  const saved = Math.max(0, orig - disc) + TSHIRT + TRIP + (codeApplied ? codeOff : 0);
  const r0 = (n: number) => Math.round(n) + ' €';
  const nights = info?.nights ?? 6;
  const rating = info?.rating ?? '5,0';

  type K = keyof typeof formData;
  const lab = (k: string, extraBad = false) => `ck-lab${fieldErrors[k] || extraBad ? ' ck-err' : ''}`;
  const bad = (k: string, extraBad = false) => (fieldErrors[k] || extraBad ? 'ck-bad' : '');
  const msg = (k: string) => fieldErrors[k] ? <p className="ck-msg">{fieldErrors[k]}</p> : null;

  const txt = (name: K, label: string, o: { type?: string; placeholder?: string } = {}) => (
    <div id={`field-${name}`} className="ck-fld">
      <label className={lab(name)} htmlFor={`ck-${name}`}>{label}</label>
      <input id={`ck-${name}`} type={o.type ?? 'text'} name={name} value={formData[name] as string} onChange={handleInputChange} placeholder={o.placeholder} className={bad(name)} />
      {msg(name)}
    </div>
  );

  const dateBlock = (two: boolean) => {
    const p = two ? bd2 : bd1, set = two ? setBd2 : setBd1;
    const f = (two ? 'birthDate2' : 'birthDate') as 'birthDate' | 'birthDate2';
    const dR = two ? d2Ref : d1Ref, mR = two ? m2Ref : m1Ref, yR = two ? y2Ref : y1Ref;
    const ageBad = two ? birthDate2Error : birthDateError;
    const ageMsg = two ? birthDate2Msg : birthDateMsg;
    const c = bad(f, ageBad);
    return (
      <div id={`field-${f}`} className="ck-fld">
        <label className={lab(f, ageBad)} htmlFor={f}>Dátum Narodenia *</label>
        <div className="ck-date">
          <input ref={dR} id={f} type="text" inputMode="numeric" placeholder="DD" maxLength={2} value={p.d} className={c}
            onChange={e => handleDatePart('day', e.target.value, p, set, f, dR, mR, yR)} />
          <span>/</span>
          <input ref={mR} type="text" inputMode="numeric" placeholder="MM" maxLength={2} value={p.m} className={c}
            onChange={e => handleDatePart('month', e.target.value, p, set, f, dR, mR, yR)}
            onKeyDown={e => e.key === 'Backspace' && p.m === '' && dR.current?.focus()} />
          <span>/</span>
          <input ref={yR} type="text" inputMode="numeric" placeholder="YYYY" maxLength={4} value={p.y} className={`ck-y ${c}`}
            onChange={e => handleDatePart('year', e.target.value, p, set, f, dR, mR, yR)}
            onKeyDown={e => e.key === 'Backspace' && p.y === '' && mR.current?.focus()} />
        </div>
        {fieldErrors[f] && !ageBad && <p className="ck-msg">{fieldErrors[f]}</p>}
        {ageBad && <p className="ck-msg">{ageMsg ?? ageErrorMsg}</p>}
      </div>
    );
  };

  const intol = (two: boolean) => {
    const k = (two ? 'hasIntolerance2' : 'hasIntolerance') as K;
    const d = (two ? 'intoleranceDetails2' : 'intoleranceDetails') as K;
    return (
      <div className="ck-fld">
        <span className="ck-lab">Intolerancie v stravovaní *</span>
        <div className="ck-opts">
          <label className="ck-opt"><input type="radio" name={k} value="ano" checked={formData[k] === 'ano'} onChange={handleInputChange} /> Áno, má intoleranciu / špeciálnu stravu</label>
          <label className="ck-opt"><input type="radio" name={k} value="nie" checked={formData[k] === 'nie'} onChange={handleInputChange} /> Nie, nemá žiadnu intoleranciu</label>
        </div>
        {formData[k] === 'ano' && (
          <div id={`field-${d}`} className="ck-fld" style={{ marginTop: 12 }}>
            <label className={lab(d)} htmlFor={`ck-${d}`}>Prosím špecifikujte špeciálnu stravu dieťaťa *</label>
            <textarea id={`ck-${d}`} name={d} value={formData[d] as string} onChange={handleInputChange} rows={3} className={bad(d)} />
            {msg(d)}
          </div>
        )}
      </div>
    );
  };

  const tshirt = (two: boolean) => {
    const k = (two ? 'tshirtSize2' : 'tshirtSize') as K;
    return (
      <div id={`field-${k}`} className="ck-fld">
        <label className={lab(k)} htmlFor={`ck-${k}`}>Vyberte veľkosť trička Bombovo *</label>
        <select id={`ck-${k}`} name={k} value={formData[k] as string} onChange={handleInputChange} className={bad(k)}>
          <option value="">Zvoľte veľkosť</option>
          {tshirtSizes.length > 0
            ? tshirtSizes.map(s => <option key={s.id} value={String(s.id)}>{s.nazev}</option>)
            : <>
                <option value="1">122 (7-8 rokov)</option>
                <option value="2">136 (9-11 rokov)</option>
                <option value="3">146 (12-14 rokov)</option>
                <option value="4">S</option>
                <option value="5">M</option>
                <option value="6">L</option>
                <option value="7">XL</option>
              </>}
        </select>
        {msg(k)}
      </div>
    );
  };

  const childFields = (two: boolean) => {
    const s = two ? '2' : '';
    return (
      <>
        <div className="ck-two">{txt(`childFirstName${s}` as K, 'Meno Dieťaťa *')}{txt(`childLastName${s}` as K, 'Priezvisko Dieťaťa *')}</div>
        {dateBlock(two)}
        <div className="ck-two">{txt(`childStreet${s}` as K, 'Ulica dieťaťa *')}{txt(`childStreetNumber${s}` as K, 'Číslo domu *')}</div>
        <div className="ck-two">{txt(`childCity${s}` as K, 'Mesto *')}{txt(`childZip${s}` as K, 'PSČ *', { placeholder: 'napr. 81101' })}</div>
        {intol(two)}
        {txt(`roomWith${s}` as K, 'Ubytovať s (nepovinné)', { placeholder: 'Meno kamaráta/kamarátky' })}
        {tshirt(two)}
      </>
    );
  };

  const photos = info?.photos ?? [];

  return (
    <div className="min-h-screen flex flex-col bg-white max-w-[100vw] overflow-x-hidden">
      <style>{CK_CSS}</style>
      <div className="bg-bombovo-gray">
        <TopBar />
      </div>
      <Header />

      <main className="flex-grow overflow-x-hidden ck">
        <section className="ck-top" style={{ background: '#F1F2F0', paddingBottom: photos.length ? undefined : 48 }}>
          <h1>Rezervácia Tábora {campName}</h1>
          <div className="ck-proof">
            <div className="ck-chip">
              <svg className="ck-ic" viewBox="0 0 24 24" fill="none" stroke="#3772FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 10h17M8 3v4M16 3v4" /><circle cx="8.5" cy="14.5" r="1" fill="#3772FF" /><circle cx="12" cy="14.5" r="1" fill="#3772FF" /><circle cx="15.5" cy="14.5" r="1" fill="#3772FF" /></svg>
              {dateStart} - {dateEnd}
            </div>
            <div className="ck-chip">
              <svg className="ck-ic" viewBox="0 0 24 24" fill="none" stroke="#3772FF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.6" /></svg>
              {campLocation}
            </div>
          </div>
        </section>
        {photos.length > 0 && (
          <div className="ck-strip">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {photos.map((src, i) => <img key={src} src={src} alt={`Deti na tábore ${campName}`} loading={i < 3 ? 'eager' : 'lazy'} />)}
          </div>
        )}

        {isSubmitted ? (
          <div className="mx-auto px-4 sm:px-6 lg:px-8" style={{ maxWidth: '1064px' }}>
            <div className="bg-white rounded-3xl border-4 border-bombovo-blue p-6 md:p-8 my-12">
              <div className="text-center py-16 space-y-6">
                <h2 className="text-2xl md:text-4xl font-bold text-bombovo-dark mb-6 md:whitespace-nowrap">
                  Ďakujeme za vašu rezerváciu a nevieme sa dočkať!
                </h2>
                <p className="text-lg md:text-xl text-bombovo-dark leading-relaxed">
                  Vaša rezervácia bola úspešne odoslaná. V priebehu niekoľkých minút by vám mal prísť email s inštrukciami na platbu a s celkovými inštrukciami.
                </p>
                <p className="text-base md:text-lg text-bombovo-dark leading-relaxed">
                  Ak máte nejaké ďalšie otázky, prosím neváhajte nás kontaktovať na email:{" "}
                  <a href="mailto:bombovo@bombovo.sk" className="text-bombovo-red font-semibold hover:underline">bombovo@bombovo.sk</a>{" "}
                  alebo na čísle{" "}
                  <a href="tel:+421915774213" className="text-bombovo-red font-semibold hover:underline">+421 915 774 213</a>
                </p>
              </div>
            </div>
          </div>
        ) : (
          <section className={`ck-co${photos.length ? ' ck-after-strip' : ''}`}>
            <div className="ck-l">
              <form className="ck-lin" onSubmit={handleSubmit} noValidate>
                <HeldTimer />

                <h2>Informácie Zákonného Zástupcu</h2>
                <div className="ck-two">{txt('parentFirstName', 'Meno *')}{txt('parentLastName', 'Priezvisko *')}</div>
                <div className="ck-two">{txt('street', 'Ulica *')}{txt('streetNumber', 'Číslo domu *')}</div>
                <div className="ck-two">{txt('city', 'Mesto *')}{txt('zip', 'PSČ *')}</div>
                <div className="ck-two">{txt('phone', 'Telefón *', { type: 'tel' })}{txt('email', 'Email *', { type: 'email' })}</div>

                <h2 className="ck-mt">Informácie Dieťaťa</h2>
                {childFields(false)}

                <div className="ck-add2">
                  <div className="ck-vt">Voliteľné</div>
                  <label className="ck-chk">
                    <input type="checkbox" name="hasSecondChild" checked={formData.hasSecondChild} onChange={handleInputChange} />
                    <span className="ck-pl" aria-hidden="true">+</span> Pridať 2. dieťa (súrodenec)
                  </label>
                </div>
                {formData.hasSecondChild && (
                  <div className="ck-kid2">
                    <h3>Informácie 2. Dieťaťa</h3>
                    {childFields(true)}
                  </div>
                )}

                <div id="field-discountCode" className={`ck-fld${discountStatus === 'applied' ? ' zk-ok' : discountStatus === 'error' ? ' zk-bad' : ''}`}>
                  <label className="ck-lab" htmlFor="ck-discountCode">Zľavový kupón (nepovinné)</label>
                  <div className="zk-field">
                    <input
                      id="ck-discountCode"
                      type="text"
                      name="discountCode"
                      autoComplete="off"
                      value={formData.discountCode}
                      onChange={e => {
                        handleInputChange(e);
                        if (discountStatus !== 'idle' && e.target.value.trim().toUpperCase() !== formData.discountCode.trim().toUpperCase()) {
                          setDiscountStatus('idle');
                          setDiscountMessage(null);
                          setAppliedDiscountParamId(null);
                          setDiscountedPriceFromCode(null);
                          setCodeOff(0);
                        }
                      }}
                      placeholder="Zadajte zľavový kód"
                    />
                    <button type="button" className="zk-btn" onClick={() => handleApplyDiscount()} disabled={discountStatus === 'applying' || !formData.discountCode.trim()}>
                      {discountStatus === 'applying' ? 'Overujem...' : 'Uplatniť'}
                    </button>
                  </div>
                  {discountMessage && <p className="zk-msg">{discountMessage}</p>}
                  {codeApplied && (
                    <div className="zk-live">
                      <span className="lbl">Cena tábora</span>
                      <CountDown from={disc} to={disc - codeOff} decimals={0} className="zk-num" doneClassName="zk-done" />
                      <span className="zk-chip">−{Math.round(codeOff)} € kód</span>
                    </div>
                  )}
                </div>

                <div className="ck-fld">
                  <span className="ck-lab">Súhlas so zverejnením fotografií *</span>
                  <div className="ck-row2">
                    <label className="ck-opt"><input type="radio" name="photoConsent" value="ano" checked={formData.photoConsent === 'ano'} onChange={handleInputChange} /> Áno</label>
                    <label className="ck-opt"><input type="radio" name="photoConsent" value="nie" checked={formData.photoConsent === 'nie'} onChange={handleInputChange} /> Nie</label>
                  </div>
                  <p className="ck-hint">Pri voľbe &ldquo;Nie&rdquo; bude dieťa nosiť červený náramok a nebude na spoločných fotkách.</p>
                </div>

                <div id="field-gdprConsent">
                  <label className="ck-chk">
                    <input type="checkbox" name="gdprConsent" checked={formData.gdprConsent} onChange={handleInputChange} />
                    <span className={fieldErrors.gdprConsent ? 'ck-err' : ''}>Súhlasím so zasielaním noviniek v zmysle GDPR dokumentácie *</span>
                  </label>
                  {msg('gdprConsent')}
                </div>
                <label className="ck-chk">
                  <input type="checkbox" name="insurance" checked={formData.insurance} onChange={handleInputChange} />
                  <span>Mám záujem o komplexné cestovné poistenie ECP (4.50 €)</span>
                </label>

                <h2 className="ck-mt">Platba</h2>
                <div className="ck-pay"><i aria-hidden="true" />Zaplatím zálohu min 50 eur a zostatok doplatím najneskôr 2 týždne pred nástupom</div>
                <div className="ck-fld" style={{ marginTop: 16 }}>
                  <label className="ck-lab" htmlFor="ck-additionalInfo">Ostatné informácie</label>
                  <textarea id="ck-additionalInfo" name="additionalInfo" value={formData.additionalInfo} onChange={handleInputChange} rows={3} placeholder="Tu môžete uviesť akékoľvek dodatočné informácie..." />
                </div>

                <h2 className="ck-mt">Cenový prehľad</h2>
                <div className="ck-sum">
                  <div className="ck-ln"><span>Cena tábora:</span><span className="ck-strike">{fmt(orig)}</span></div>
                  <div className="ck-ln ck-free"><span>Táborové tričko Bombovo</span><span><s>{fmt(TSHIRT)}</s><b>0.00 €</b></span></div>
                  <div className="ck-ln ck-free"><span>Výlet</span><span><s>{fmt(TRIP)}</s><b>0.00 €</b></span></div>
                  <div className="ck-ln ck-save"><span>Spolu ušetríte</span><span>{fmt(saved)}</span></div>
                  <div className="ck-ln">
                    <span style={{ fontWeight: codeApplied ? 400 : 700 }}>Zľavnená cena:</span>
                    <span className={codeApplied ? 'zk-was' : 'zk-big'}>{fmt(disc)}</span>
                  </div>
                  {codeApplied && (
                    <div className="ck-ln zk-coderow">
                      <span>Cena s kódom „{formData.discountCode.trim().toUpperCase()}“:</span>
                      <CountDown from={disc} to={priceNow} decimals={2} className="zk-big" />
                    </div>
                  )}
                  {discountStatus === 'applied' && !codeApplied && (
                    <div className="ck-ln zk-coderow"><span>Zľavový kód „{formData.discountCode.toUpperCase()}“:</span><span>uplatnený ✓</span></div>
                  )}
                  {formData.insurance && (
                    <>
                      <div className="ck-ln"><span>Cestovné poistenie ECP:</span><span>+ 4.50 €</span></div>
                      <div className="ck-ln ck-tot"><span>Spolu:</span><span>{fmt(priceNow + 4.5)}</span></div>
                    </>
                  )}
                </div>

                {(submitError || submitErrorNode) && <div className="ck-error">{submitErrorNode ?? submitError}</div>}
                <button className="ck-send" type="submit" disabled={isSubmitting}>{isSubmitting ? 'Odosielam...' : 'Odoslať rezerváciu'}</button>

                <div className="ck-trust">
                  {/* eslint-disable @next/next/no-img-element */}
                  {info?.star && <div><span className="ck-ti"><img src={info.star} alt="" /></span>{rating} z 5</div>}
                  <div><span className="ck-ti"><img src="/images/checkout/garancia-100.webp" alt="" /></span>Garancia vrátenia peňazí</div>
                  <div><span className="ck-ti"><img src="/images/checkout/zaloha.webp" alt="" /></span>Záloha len 50 €</div>
                </div>
                <figure className="ck-qt">
                  <img src="/images/checkout/recenzia-google.webp" alt="Recenzia na Google od Marty Antalkovej, 5 z 5 hviezdičiek: Dcéra sa každoročne vracia z tábora nabitá energiou, s kopou zážitkov…" loading="lazy" />
                  {/* eslint-enable @next/next/no-img-element */}
                </figure>
              </form>
            </div>

            <aside className="ck-r">
              <div className="ck-rin">
                <div className="ck-g">
                  <div className="ck-gt">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/images/checkout/garancia-100.webp" alt="Garancia vrátenia peňazí 100 %" />
                    <h3>Garancia vrátenia peňazí</h3>
                  </div>
                  <p>Ak sa vášmu dieťaťu na tábore nebude páčiť, môžete si poň kedykoľvek prísť. Peniaze za zvyšné dni vám vrátime v plnej výške. Ak sa rozhodnete rezerváciu zrušiť, peniaze vám vrátime tiež.</p>
                </div>

                <div className="ck-incl">
                  <h4>Čo dostane za <s className="ck-was">{r0(orig)}</s> <span className="ck-now">{r0(codeApplied ? priceNow : disc)}</span> <span className="ck-savepill">Ušetríte {Math.round(saved)} €</span></h4>
                  <ul>
                    <li className="ck-fr"><span>Táborové tričko Bombovo</span><span className="ck-pr"><s>{TSHIRT} €</s> <b>0 €</b></span></li>
                    <li className="ck-fr"><span>Výlet/workshop</span><span className="ck-pr"><s>{TRIP} €</s> <b>0 €</b></span></li>
                    <li>Vyškolení animátori a zdravotník</li>
                    <li>Ubytovanie na {nights} {nights >= 5 ? 'nocí' : 'noci'}</li>
                    <li>Strava 5× denne + pitný režim</li>
                    <li>Celý program</li>
                    {(info?.pool ?? true) && <li>Vstup do bazéna</li>}
                    <li>Fotky od fotografov na email</li>
                  </ul>
                </div>

                {info && (
                  <>
                    <div className="ck-rh">Čo hovoria rodičia a deti</div>
                    <div className="ck-score"><b>{rating} <span>z 5</span></b><div className="ck-s" aria-label="5 hviezd">★★★★★</div></div>
                    {GOOGLE_REVIEWS.map(r => (
                      <figure className="ck-rc ck-gimg" key={r.src}>
                        <img src={r.src} alt={r.alt} loading="lazy" />
                      </figure>
                    ))}
                  </>
                )}
              </div>
            </aside>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
}

// „Miesto pre vás držíme ešte 10:00“: counts down on screen only (Matej: visual only is fine).
function HeldTimer() {
  const [s, setS] = useState(600);
  useEffect(() => {
    const t = setInterval(() => setS(v => (v > 0 ? v - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="ck-held" role="timer">
      <svg className="ck-hi" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="13.5" r="7.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M12 9.5v4l2.5 2M9.5 3h5M12 3v3" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" /></svg>
      <span>Miesto pre vás držíme ešte</span> <b>{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</b>
    </div>
  );
}

const CK_CSS = `
.ck{color:#080708;line-height:1.6}
.ck-top{padding:56px 24px 120px;text-align:center}
.ck-top h1{margin:0;font-size:52px;line-height:1.1;letter-spacing:-.03em;font-weight:800}
.ck-proof{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin-top:40px}
.ck-chip{display:flex;align-items:center;gap:10px;background:#fff;border-radius:999px;padding:10px 20px 10px 14px;font-size:16px;font-weight:700;box-shadow:0 1px 0 rgba(8,7,8,.06),0 10px 24px -18px rgba(8,7,8,.45)}
.ck-ic{width:24px;height:24px;flex:none}
.ck-strip{display:flex;gap:16px;max-width:1240px;margin:-84px auto 0;padding:0 24px}
.ck-strip img{flex:1;min-width:0;height:200px;object-fit:cover;border-radius:16px;border:5px solid #fff;box-shadow:0 18px 30px -20px rgba(8,7,8,.55)}
.ck-strip img:nth-child(1){transform:rotate(-1.6deg)}
.ck-strip img:nth-child(2){transform:rotate(1.2deg) translateY(6px)}
.ck-strip img:nth-child(3){transform:rotate(-.8deg)}
.ck-strip img:nth-child(4){transform:rotate(1.5deg) translateY(4px)}
.ck-strip img:nth-child(5){transform:rotate(-1.2deg)}
.ck-co{display:grid;grid-template-columns:53.5% 46.5%;background:linear-gradient(to right,#fff 53.5%,#F6F7F5 53.5%)}
.ck-l{background:#fff;display:flex;justify-content:flex-end;padding:44px 56px 80px}
.ck-r{background:#F6F7F5;padding:44px 56px 80px}
.ck-after-strip .ck-l,.ck-after-strip .ck-r{padding-top:72px}
.ck-lin{width:100%;max-width:580px}.ck-rin{width:100%;max-width:440px}
.ck h2{font-size:22px;font-weight:800;letter-spacing:-.01em;margin:0 0 16px;line-height:1.3}
.ck h2.ck-mt{margin-top:36px}
.ck-lab{display:block;font-size:14px;font-weight:600;margin-bottom:5px;color:#33373C}
.ck-err{color:#DF2935!important}
.ck-msg{margin:5px 0 0;font-size:13px;font-weight:600;color:#DF2935}
.ck-fld{margin-bottom:14px}
.ck input[type=text],.ck input[type=email],.ck input[type=tel],.ck textarea,.ck select{width:100%;font:inherit;font-size:15px;padding:11px 13px;border:1.5px solid #D3D6D3;border-radius:10px;background:#fff;color:#080708}
.ck input:focus,.ck textarea:focus,.ck select:focus{outline:none;border-color:#3772FF;box-shadow:0 0 0 3px rgba(55,114,255,.15)}
.ck input.ck-bad,.ck textarea.ck-bad,.ck select.ck-bad{border-color:#DF2935}
.ck-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.ck-date{display:flex;gap:8px;align-items:center}.ck .ck-date input{width:70px;text-align:center}.ck .ck-date input.ck-y{width:96px}
.ck-opts{display:grid;gap:8px}
.ck-opt{display:flex;gap:10px;align-items:center;border:1.5px solid #D3D6D3;border-radius:10px;padding:10px 13px;font-size:15px;cursor:pointer}
.ck-opt:has(input:checked){border-color:#3772FF;background:#F2F6FF}
.ck-opt input{accent-color:#3772FF;width:17px;height:17px;margin:0}
.ck-row2{display:flex;gap:8px}.ck-row2 .ck-opt{flex:1}
.ck-chk{display:flex;gap:10px;align-items:flex-start;font-size:15px;cursor:pointer;margin:12px 0}
.ck-chk input{width:18px;height:18px;margin-top:3px;accent-color:#3772FF;flex:none}
.ck-hint{font-size:13px;color:#5B6168;margin:6px 0 0}
.ck-pay{border:1.5px solid #3772FF;background:#F2F6FF;border-radius:10px;padding:12px 14px;font-size:15px;display:flex;gap:10px;align-items:flex-start}
.ck-pay i{flex:none;width:18px;height:18px;border-radius:50%;border:5px solid #3772FF;background:#fff;margin-top:2px}
.ck-held{margin:0 0 30px;background:#F8EBEB;border-radius:16px;padding:14px 18px;display:flex;align-items:center;gap:8px;font-weight:600;font-size:16px;color:#8B2323}
.ck-hi{width:20px;height:20px;flex:none}
.ck-held b{color:#8B2323;font-size:18px;font-weight:800;font-variant-numeric:tabular-nums}
.ck-add2{border:2px dashed #FDCA40;border-radius:14px;overflow:hidden;margin:18px 0;background:#FFFBEA}
.ck-vt{background:#FDCA40;text-align:center;font-size:13px;font-weight:700;padding:5px 0}
.ck-add2 .ck-chk{margin:0;padding:13px 16px;font-weight:700;font-size:16px;align-items:center}
.ck-add2 .ck-chk input{margin-top:0}
.ck-pl{font-size:20px;line-height:1;font-weight:700}
.ck-kid2{background:#F6F7F5;border:1.5px solid #E1E4E1;border-radius:16px;padding:20px 20px 22px;margin:4px 0 18px;animation:zkdrop .35s ease-out both}
.ck-kid2 h3{margin:0 0 14px;font-size:19px;font-weight:800}
.zk-field{display:flex;gap:8px}.zk-field input{flex:1;min-width:0}
.zk-btn{font:inherit;font-weight:700;border:2px solid #080708;background:#FDCA40;color:#080708;border-radius:12px;padding:0 20px;cursor:pointer;white-space:nowrap;transition:transform .15s}
.zk-btn:hover:not(:disabled){transform:translateY(-1px)}.zk-btn:active:not(:disabled){transform:translateY(1px)}
.zk-btn:disabled{opacity:.55;cursor:default}.zk-btn:focus-visible{outline:4px solid rgba(55,114,255,.4);outline-offset:2px}
.zk-ok input{border-color:#3E9B4F!important}.zk-bad input{border-color:#DF2935!important}
.zk-msg{margin:8px 0 0;font-size:15px;font-weight:600;color:#2F8A3E}.zk-bad .zk-msg{color:#DF2935}
.zk-live{margin-top:12px;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 18px;border-radius:14px;background:#F1F2F0;animation:zkdrop .4s ease-out both}
.zk-live .lbl{font-size:15px;color:#5B6168;font-weight:600}
.zk-num{font-size:32px;font-weight:800;letter-spacing:-.5px;font-variant-numeric:tabular-nums;color:#080708}
.zk-done{color:#DF2935}
.zk-chip{font-size:15px;font-weight:800;color:#fff;background:#2F8A3E;border-radius:999px;padding:4px 12px}
.zk-big{font-size:26px;font-weight:800;color:#DF2935;letter-spacing:-.02em;font-variant-numeric:tabular-nums}
.zk-was{color:#9AA09A;font-weight:600;text-decoration:line-through;text-decoration-color:#DF2935;text-decoration-thickness:2px}
.zk-coderow{color:#2F8A3E;font-weight:700;animation:zkdrop .45s ease-out both}
@keyframes zkdrop{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.ck-sum{border:1.5px solid #D3D6D3;border-radius:14px;padding:16px 18px;margin-top:4px}
.ck-ln{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:6px 0;font-size:16px}
.ck-strike{text-decoration:line-through;text-decoration-thickness:2px}
.ck-free{font-size:15px}
.ck-free>span:first-child::before{content:"✓";color:#2F8A3E;font-weight:800;margin-right:8px}
.ck-free s{color:#8A8F95;margin-right:10px}
.ck-free b{color:#2F8A3E;font-weight:800}
.ck-save{background:#2F8A3E;color:#fff;border-radius:12px;margin:10px -6px;padding:12px 14px;font-weight:800;font-size:17px;align-items:center;box-shadow:0 8px 18px -12px rgba(47,138,62,.9)}
.ck-save>span:last-child{background:#fff;color:#2F8A3E;border-radius:999px;padding:4px 14px;white-space:nowrap;font-size:18px;font-variant-numeric:tabular-nums}
.ck-tot{border-top:1px solid #DADDDA;margin-top:6px;padding-top:12px;font-weight:700}
.ck-error{margin-top:18px;padding:14px 16px;background:#FDECEC;border:2px solid #F28B8B;border-radius:12px;color:#B3261E;font-weight:600;font-size:14px}
.ck-send{display:block;width:100%;margin-top:22px;font:inherit;font-size:19px;font-weight:800;color:#fff;background:#DF2935;border:0;border-radius:14px;padding:17px;cursor:pointer;box-shadow:0 10px 22px -12px rgba(223,41,53,.8);transition:transform .15s,background-color .15s}
.ck-send:hover:not(:disabled){background:#C9212C}.ck-send:active:not(:disabled){transform:translateY(1px)}
.ck-send:disabled{opacity:.6;cursor:not-allowed}.ck-send:focus-visible{outline:4px solid rgba(55,114,255,.4);outline-offset:3px}
.ck-trust{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:22px;text-align:center;font-size:15px;font-weight:700;line-height:1.3}
.ck-trust>div{display:flex;flex-direction:column;align-items:center;gap:10px}
.ck-ti{width:72px;height:72px;display:grid;place-items:center}
.ck-ti img{width:72px;height:72px;object-fit:contain}
.ck-qt{position:relative;margin:46px 0 0;background:#FFF6D9;border:2px solid #FDCA40;border-radius:18px;padding:14px}
.ck-qt::before{content:"\\201C";position:absolute;top:-26px;left:18px;font-size:84px;line-height:1;font-weight:800;color:#3772FF}
.ck-qt img{display:block;width:100%;border-radius:12px}
.ck-g{background:#fff;border:2px solid #080708;border-radius:20px;padding:22px;box-shadow:6px 6px 0 #3772FF}
.ck-gt{display:flex;gap:16px;align-items:center;margin-bottom:10px}
.ck-gt img{width:86px;flex:none}
.ck-g h3{margin:0;font-size:22px;line-height:1.2;letter-spacing:-.01em;font-weight:800}
.ck-g p{margin:0;font-size:15px;color:#33373C}
.ck-incl{margin:22px 0 0;padding:18px 20px;background:#fff;border-radius:18px}
.ck-incl h4{margin:0 0 14px;font-size:19px;line-height:1.25;letter-spacing:-.01em;white-space:nowrap;font-weight:800}
.ck-was{color:#9AA09A;font-weight:600;text-decoration-color:#DF2935;text-decoration-thickness:2px}
.ck-now{color:#DF2935;font-weight:800;font-variant-numeric:tabular-nums}
.ck-savepill{display:inline-block;vertical-align:3px;margin-left:4px;white-space:nowrap;font-size:13px;font-weight:800;color:#fff;background:#2F8A3E;border-radius:999px;padding:3px 11px}
.ck-incl ul{margin:0;padding:0;list-style:none;display:grid;gap:7px;font-size:15px}
.ck-incl li{display:flex;gap:9px}.ck-incl li::before{content:"✓";color:#3772FF;font-weight:800}
.ck-incl li.ck-fr::before{color:#DF2935}
.ck-pr{margin-left:auto;white-space:nowrap}
.ck-pr s{color:#8A8F95;margin-right:4px}
.ck-pr b{color:#2F8A3E;font-weight:800}
.ck-rh{margin:30px 0 12px;font-size:20px;font-weight:800;letter-spacing:-.01em}
.ck-score{display:flex;align-items:center;gap:16px;margin:0 0 12px;padding:18px 20px;background:#fff;border-radius:18px}
.ck-score b{font-size:46px;font-weight:800;letter-spacing:-.03em;line-height:1}
.ck-score b span{font-size:22px;color:#5B6168;letter-spacing:0}
.ck-score .ck-s{font-size:28px;letter-spacing:2px;line-height:1.1}
.ck-s{color:#F2A900}
.ck-rc{background:#fff;border-radius:18px;padding:18px 20px;margin-bottom:12px}
.ck-hd{display:flex;align-items:center;gap:10px;margin-bottom:8px}
.ck-nm{font-weight:700;font-size:15px;line-height:1.2}
.ck-rc .ck-s{letter-spacing:1px;font-size:15px;margin-left:auto}
.ck-rc p{margin:0;font-size:15px}
.ck-rc.ck-gimg{margin:0 0 12px;padding:8px;overflow:hidden}
.ck-rc.ck-gimg img{display:block;width:100%;height:auto;border-radius:12px}
@media (max-width:900px){
 .ck-top{padding:36px 16px 90px}
 .ck-top h1{font-size:32px}
 .ck-proof{gap:6px;margin-top:20px;flex-wrap:nowrap}
 .ck-chip{font-size:12px;gap:5px;padding:6px 10px 6px 8px;white-space:nowrap}
 .ck-ic{width:15px;height:15px}
 .ck-strip{gap:8px;margin-top:-64px;padding:0 12px}
 .ck-strip img{height:110px;border-width:3px;border-radius:10px}
 .ck-strip img:nth-child(n+4){display:none}
 .ck-co{grid-template-columns:1fr;background:#fff}
 .ck-l,.ck-r{padding:28px 16px 40px;justify-content:center}
 .ck-l{padding-bottom:28px}
 .ck-r,.ck-after-strip .ck-r{padding-top:26px}
 .ck-after-strip .ck-l{padding-top:22px}
 .ck-two{grid-template-columns:1fr;gap:0}
 .ck-incl{padding:16px 14px}
 .ck-incl h4{font-size:14.5px}
 .ck-savepill{font-size:11px;padding:2px 8px;vertical-align:2px;margin-left:2px}
 .ck-qt{display:none}
 .ck-trust{display:none}
 .zk-live{flex-wrap:nowrap;gap:8px;padding:10px 14px}
 .zk-live .lbl{font-size:13px}
 .zk-num{font-size:24px}
 .zk-chip{font-size:12px;padding:4px 9px;margin-left:auto;white-space:nowrap}
 .ck-sum{padding:12px}
 .ck-ln{font-size:13.5px;gap:8px;align-items:center}
 .ck-ln>span:first-child{min-width:0}
 .ck-ln>span:last-child{white-space:nowrap;flex:none}
 .ck-free{font-size:13px}
 .ck-free>span:first-child{white-space:nowrap}
 .ck-free>span:first-child::before{margin-right:5px}
 .ck-free s{margin-right:6px}
 .zk-big{font-size:20px}
 .ck-tot{font-size:15px}
}
@media (prefers-reduced-motion:reduce){.zk-live,.zk-coderow,.ck-kid2{animation:none}}
`;

// Number that counts down from `from` to `to` once (the discount-code price).
function CountDown({ from, to, decimals, className, doneClassName }: { from: number; to: number; decimals: number; className?: string; doneClassName?: string }) {
  const [v, setV] = useState(from);
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(to); setDone(true); return; }
    setDone(false);
    let raf = 0;
    const t0 = performance.now();
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / 1100), e = 1 - Math.pow(1 - p, 3);
      setV(from - (from - to) * e);
      if (p < 1) raf = requestAnimationFrame(step); else setDone(true);
    };
    const start = setTimeout(() => { raf = requestAnimationFrame(step); }, 250);
    return () => { clearTimeout(start); cancelAnimationFrame(raf); };
  }, [from, to]);
  const shown = decimals === 0 ? Math.round(v) + ' €' : (done ? to : Math.round(v)).toFixed(decimals) + ' €';
  return <span className={`${className ?? ''} transition-colors duration-500 ${done && doneClassName ? doneClassName : ''}`}>{shown}</span>;
}
