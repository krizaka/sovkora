import { SITE_DESCRIPTION, SITE_DESCRIPTION_FR, WWW_URL } from "@/app/_seo/seo";
import { shareImage } from "@/app/_seo/share-image";
import { BUILD_LOCALE } from "@public-build/build-locale";

export const dynamic = "force-static";

/** The picture of a shared link of the public site, in the build's language: written once, to `/fr/og.png` and `/en/og.png` (krizaka-internal#7443). */
export function GET() {
  return shareImage(BUILD_LOCALE === "fr" ? SITE_DESCRIPTION_FR : SITE_DESCRIPTION, new URL(WWW_URL).host);
}
