import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageLocale } from "@/app/_seo/page-locale";
import { SITE_NAME } from "@/app/_seo/seo";
import { publicHome } from "@/core/context/translations.publicHome";
import { PackResultPage } from "@/features/landing/components/home/PackResultPage";
import { PACK_RESULTS, packResult } from "@/features/landing/utils/pack-results";

interface Props {
  params: Promise<{ pack: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return PACK_RESULTS.map(({ pack }) => ({ pack }));
}

export async function generateMetadata({ params }: Readonly<Props>): Promise<Metadata> {
  const result = packResult((await params).pack);
  if (!result) {
    return {};
  }
  const { packs, alt } = publicHome[await pageLocale()];
  return {
    title: `${packs.items[result.pack].name} · ${packs.result.title} — ${SITE_NAME}`,
    description: alt[result.output],
  };
}

/** `/catalogue/<pack>` — the recorded result of a pack, at its own address; only the packs that have one. */
export default async function PackResultRoute({ params }: Readonly<Props>) {
  const result = packResult((await params).pack);
  if (!result) {
    notFound();
  }
  return <PackResultPage pack={result.pack} />;
}
