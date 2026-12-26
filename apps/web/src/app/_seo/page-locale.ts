import { headers } from "next/headers";
import { publicBuild } from "@/core/config/build-target";
import { LOCALE_HEADER, requestLocale, type SiteLocale } from "@/core/i18n/locale-negotiation";

/** The language of a page's `<title>`: the build's in the export, which has no request, and the address's or the browser's on the dev app. */
export async function pageLocale(): Promise<SiteLocale> {
  if (publicBuild) {
    return process.env.NEXT_PUBLIC_LOCALE === "en" ? "en" : "fr";
  }
  const h = await headers();
  return requestLocale(h.get(LOCALE_HEADER), h.get("accept-language"));
}
