/**
 * The one signal a page of www.sovkora.com sends when a person arrives, so the visits are counted by day and by network of origin
 * (Grafana, dashboard `krizaka-visits`). The site is static files: the counter is the Worker of krizaka-infra
 * (`stacks/prod/observability/visits.tf`). No cookie, nothing stored in the browser, no page address sent.
 */
export const ARRIVALS_URL = "https://krizaka-visits.krizaka.workers.dev/arrivals";

const SITE_HOST = "www.sovkora.com";

export interface PageOpening {
  /** The host the page is served from. */
  host: string;
  /** `location.search`. */
  search: string;
  /** `document.referrer`. */
  referrer: string;
  /** How the page was opened (`PerformanceNavigationTiming.type`); undefined when the browser does not say. */
  navigation: string | undefined;
}

/** The previous address without its path: `https://www.linkedin.com`, `android-app://com.linkedin.android`, or nothing. */
function siteOf(referrer: string): { host: string; address: string } {
  if (!URL.canParse(referrer)) {
    return { host: "", address: "" };
  }
  const { protocol, host } = new URL(referrer);
  return { host, address: `${protocol}//${host}` };
}

/** What to send for this opening, or null when it is not an arrival: another address, a page of ours before, a reload, the back button. */
export function arrivalOf({ host, search, referrer, navigation }: PageOpening): string | null {
  const from = siteOf(referrer);
  if (host !== SITE_HOST || from.host === SITE_HOST) {
    return null;
  }
  if (navigation === "reload" || navigation === "back_forward") {
    return null;
  }
  return JSON.stringify({ referrer: from.address, source: new URLSearchParams(search).get("utm_source") ?? "" });
}

/** Sends the arrival in the background. A browser that cannot, or a refusal, changes nothing on the page. */
export function signalArrival(): void {
  try {
    const [opening] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
    const arrival = arrivalOf({
      host: window.location.host,
      search: window.location.search,
      referrer: document.referrer,
      navigation: opening?.type,
    });
    if (arrival !== null) {
      navigator.sendBeacon(ARRIVALS_URL, arrival);
    }
  } catch {
    // Counting a visit is never worth an error on the page.
  }
}
