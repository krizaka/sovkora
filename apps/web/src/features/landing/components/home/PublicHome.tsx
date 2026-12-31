"use client";

import Link from "next/link";
import { Button } from "@krizaka/ui/button";
import { Section, SectionHeading } from "@krizaka/ui/page";
import { useTranslation } from "@/core/context/LocaleContext";
import { CinematicPack } from "@/features/landing/components/home/CinematicPack";
import { ContactButton } from "@/features/landing/components/home/ContactButton";
import { Everywhere } from "@/features/landing/components/home/Everywhere";
import { FoldedSection } from "@/features/landing/components/home/FoldedSection";
import { HomeHero } from "@/features/landing/components/home/HomeHero";
import { OurFilms, Techniques } from "@/features/landing/components/home/OurFilms";
import { PublicFrame } from "@/features/landing/components/home/PublicFrame";
import { RuledLines } from "@/features/landing/components/home/RuledLines";
import { StudioResults } from "@/features/landing/components/home/StudioResults";
import { PACKS_PATH } from "@/features/landing/utils/site-nav";

/** How a job starts, and what it keeps: two short columns. */
function HowItWorks() {
  const { t } = useTranslation();
  const { start, trace } = t.publicHome;
  return (
    <Section reveal="section">
      <div data-rise className="public-home-pair grid items-start gap-x-16 gap-y-12 md:grid-cols-2">
        <SectionHeading className="mb-0!" title={start.title} lead={start.text} />
        <div>
          <SectionHeading className="mb-0!" title={trace.title} lead={trace.text} />
          <p className="m-0 mt-4 text-pretty text-body-sm text-fg-secondary">{trace.note}</p>
        </div>
      </div>
    </Section>
  );
}

/** The last word: the question, the one action, and the state of the product. */
function Closing() {
  const { t } = useTranslation();
  const { closing, packs } = t.publicHome;
  return (
    <Section id="contact" reveal="section" title={closing.title}>
      <p className="m-0 flex flex-wrap items-center gap-3">
        <ContactButton />
        <Button asChild variant="ghost" size="lg">
          <Link href={PACKS_PATH}>{packs.all}</Link>
        </Button>
      </p>
      <p className="m-0 mt-8 text-pretty text-body-sm text-fg-secondary" data-testid="public-state">
        {closing.state}
      </p>
    </Section>
  );
}

/**
 * Sovkora's public home (krizaka-internal#3339, boards approved on 2026-12-24): one page for the dev app and for the export of
 * www.sovkora.com. Our films come first, the text last; a result or a section without its real media is not drawn. Below the first
 * screen each section arrives once, when it is reached (UI-013): only the script hides one, never the HTML.
 */
export function PublicHome() {
  const { t } = useTranslation();
  const { atWork, limits } = t.publicHome;
  return (
    <PublicFrame onHome>
      <HomeHero />
      <OurFilms />
      <Techniques />
      <CinematicPack />
      <HowItWorks />
      <StudioResults />
      <Everywhere />
      <FoldedSection id="at-work" title={atWork.title}>
        <RuledLines lines={atWork.lines} large />
      </FoldedSection>
      <FoldedSection id="limits" title={limits.title}>
        <RuledLines lines={limits.lines} large />
      </FoldedSection>
      <Closing />
    </PublicFrame>
  );
}
