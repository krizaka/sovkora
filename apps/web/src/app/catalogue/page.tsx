import type { Metadata } from "next";
import { pageLocale } from "@/app/_seo/page-locale";
import { SITE_NAME } from "@/app/_seo/seo";
import { publicHome } from "@/core/context/translations.publicHome";
import { PacksPage } from "@/features/landing/components/home/PacksPage";

export async function generateMetadata(): Promise<Metadata> {
  const { title, page } = publicHome[await pageLocale()].packs;
  return { title: `${title} — ${SITE_NAME}`, description: page.lead };
}

/** `/catalogue` — the packs, for a visitor; one page file for the dev app and for the export. `/packs` is the signed-in « Plan & packs ». */
export default function CataloguePage() {
  return <PacksPage />;
}
