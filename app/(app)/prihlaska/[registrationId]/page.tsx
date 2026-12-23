import { getPayloadClient } from "@/lib/payload";
import Link from "next/link";
import { after } from "next/server";
import { cookies, headers } from "next/headers";
import TopBar from "@/components/TopBar";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getCampDetails } from "@/data/camps";
import { camps as allCamps } from "@/lib/campsData";
import RegistrationClient, { type CheckoutInfo } from "./RegistrationClient";
import checkoutData from "@/lib/tabory2027/checkout.json";
import { TRACK_COOKIE, parseTrackCookie, logTrackEvent } from "@/lib/trackEvents";
import { find2027Term, oldPriceFor, PLACE_NAME } from "@/lib/tabory2027/data";
import { T27_COOKIE, isT27Unlocked } from "@/lib/tabory2027/gate";
import { termClosed } from "@/lib/closedTerms";

interface MatchedData {
  campName: string;
  campLocation: string;
  dateStart: string;
  dateEnd: string;
  originalPrice: string;
  discountedPrice: string;
  profisTerminId?: number | null;
  id_ZajezdHotel?: number | null;
  campAge?: string | null;
  info?: CheckoutInfo | null;
}

// Search Payload CMS: iterate all camps and their dates arrays for a matching registrationId
async function findInPayload(registrationId: string): Promise<MatchedData | null> {
  try {
    const payload = await getPayloadClient();
    const result = await payload.find({
      collection: "camps",
      limit: 200,
      depth: 0,
    });

    for (const doc of result.docs) {
      const dates: any[] = (doc as any).dates ?? [];
      const match = dates.find((d) => String(d.registrationId) === registrationId);
      if (match) {
        return {
          campName: (doc as any).name ?? "",
          campLocation: (doc as any).location ?? "",
          dateStart: match.start ?? "",
          dateEnd: match.end ?? "",
          originalPrice: match.originalPrice ?? "",
          discountedPrice: match.discountedPrice ?? match.originalPrice ?? "",
          profisTerminId: match.profisTerminId ?? null,
          id_ZajezdHotel: match.id_ZajezdHotel ?? null,
          campAge: (doc as any).age ?? null,
        };
      }
    }
  } catch {
    // Payload unavailable — fall through to hardcoded data
  }
  return null;
}

// Summer 2027 dates (hidden pages, lib/tabory2027/data.ts). Only for visitors
// with the 2027 password until launch, and only dates Profis can book.
async function findIn2027(registrationId: string): Promise<MatchedData | null> {
  const hit = find2027Term(parseInt(registrationId, 10));
  if (!hit || !hit.term.ready || hit.term.price == null) return null;
  const cookieStore = await cookies();
  if (!(await isT27Unlocked(cookieStore.get(T27_COOKIE)?.value))) return null;
  const { camp, term } = hit;
  const c = (checkoutData as Record<string, Omit<CheckoutInfo, "nights"> & { nights: number }>)[camp.slug];
  return {
    campName: camp.name,
    campLocation: term.place ? PLACE_NAME[term.place] : camp.location,
    dateStart: term.od,
    dateEnd: term.do,
    originalPrice: oldPriceFor(camp, term).toFixed(2) + " €",
    discountedPrice: (term.price ?? 0).toFixed(2) + " €",
    profisTerminId: term.id,
    id_ZajezdHotel: term.zh,
    campAge: "Pre deti vo veku " + camp.age.replace(" až ", "-"),
    // nights from the term itself (the 9-day Fest has 8)
    info: c ? { ...c, nights: Math.max(1, term.days - 1) } : null,
  };
}

// Search hardcoded data files for a matching registrationId
function findInHardcoded(registrationIdNum: number): MatchedData | null {
  for (const camp of allCamps) {
    const details = getCampDetails(camp.id);
    if (!details) continue;
    const date = details.section5.dates.find(
      (d) => d.registrationId === registrationIdNum,
    );
    if (date) {
      return {
        campName: details.name,
        campLocation: details.location,
        dateStart: date.start,
        dateEnd: date.end,
        originalPrice: date.originalPrice,
        discountedPrice: date.discountedPrice,
        profisTerminId: date.profisTerminId ?? null,
        id_ZajezdHotel: date.id_ZajezdHotel ?? null,
        campAge: details.age,
      };
    }
  }
  return null;
}

export default async function RegistrationPage({
  params,
}: {
  params: Promise<{ registrationId: string }>;
}) {
  const { registrationId } = await params;

  // A date closed by hand (lib/closedTerms): no form, only a Vypredané page
  if (termClosed(registrationId)) {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        <TopBar />
        <Header />
        <main className="flex-grow flex items-center justify-center px-6 py-20">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-bombovo-dark mb-4">
              Tento termín je vypredaný
            </h1>
            <p className="text-lg text-bombovo-dark/70 mb-8">
              Prihlášky na tento termín už neprijímame.
            </p>
            <Link href="/letne-tabory" className="inline-block px-8 py-4 bg-bombovo-yellow text-bombovo-dark font-bold text-lg rounded-3xl transition-transform duration-150 hover:translate-y-0.5 active:translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bombovo-blue">
              Späť na letné tábory
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // 0. Summer 2027 (hidden pages)
  let data = await findIn2027(registrationId);

  // 1. Try Payload
  if (!data) data = await findInPayload(registrationId);

  // 2. Fall back to hardcoded files
  if (!data) {
    data = findInHardcoded(parseInt(registrationId, 10));
  }

  // 3. 404
  if (!data) {
    return (
      <div className="min-h-screen flex flex-col bg-white">
        <TopBar />
        <Header />
        <main className="flex-grow flex items-center justify-center px-6">
          <div className="text-center">
            <h1 className="text-4xl font-bold text-bombovo-dark mb-6">
              Táto rezervácia neexistuje
            </h1>
            <Link href="/letne-tabory">
              <button className="px-8 py-4 bg-bombovo-yellow text-bombovo-dark font-bold text-lg rounded-3xl hover:translate-y-0.5 transition-transform duration-150">
                Späť na letné tábory
              </button>
            </Link>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  // Attribution funnel: log "opened_registration" if this visitor carries a
  // first-touch wristband from an advertorial/ad click.
  const cookieStore = await cookies();
  const track = parseTrackCookie(cookieStore.get(TRACK_COOKIE)?.value);
  if (track) {
    const headersList = await headers();
    const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const userAgent = headersList.get("user-agent") ?? "";
    const referrer = headersList.get("referer") ?? "";
    after(async () => {
      await logTrackEvent(track, "opened_registration", { registrationId, ip, userAgent, referrer });
    });
  }

  return (
    <RegistrationClient
      campName={data.campName}
      campLocation={data.campLocation}
      dateStart={data.dateStart}
      dateEnd={data.dateEnd}
      originalPrice={data.originalPrice}
      discountedPrice={data.discountedPrice}
      registrationId={registrationId}
      profisTerminId={data.profisTerminId ?? null}
      id_ZajezdHotel={data.id_ZajezdHotel ?? null}
      campAge={data.campAge ?? null}
      info={data.info ?? null}
    />
  );
}
