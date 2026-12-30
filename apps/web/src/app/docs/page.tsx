import type { Metadata } from "next";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { LandingFooter } from "@/features/landing/components/LandingFooter";
import { DocsHub, type HubJourney } from "@/features/docs/components/DocsHub";
import { JOURNEY_IDS, findPage, pageHref, pagesOf, searchIndex } from "@/features/docs/utils/docs";
import { translations } from "@/core/context/translations";

const m = translations.en.docs;

export const metadata: Metadata = { title: m.meta, description: m.metaDescription };

/** `/docs` — the hub of the documentation, organised by what the reader came to do. */
export default function DocsHubPage() {
  // A journey with no published page has no card, and a popular page that is not published is not listed (the public export publishes a part of the pages).
  const journeys: HubJourney[] = JOURNEY_IDS.flatMap((id) => {
    const pages = pagesOf(id);
    return pages.length === 0
      ? []
      : [
          {
            id,
            href: pageHref(pages[0].slug),
            links: pages.slice(0, 4).map((p) => ({ href: pageHref(p.slug), label: p.title })),
          },
        ];
  });
  const popular = ["101", "concepts", "studio-guide"]
    .map((s) => findPage(s))
    .filter((p) => p !== null)
    .map((p) => ({ href: pageHref(p.slug), title: p.title, journey: p.journey }));
  return (
    <>
      <LandingNav onHome={false} />
      <main id="main" className="min-h-screen bg-surface-0 text-fg">
        <DocsHub index={searchIndex()} journeys={journeys} popular={popular} />
      </main>
      <LandingFooter />
    </>
  );
}
