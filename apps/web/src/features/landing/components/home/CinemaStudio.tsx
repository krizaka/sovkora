"use client";

import { cn } from "@krizaka/ui/cn";
import { Section } from "@krizaka/ui/page";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";

/** A screen of the mock-up, whole on a desktop and taken on a phone below that, in the language of the page. */
function MockUpScreen({ picture, className }: Readonly<{ picture: ShownPicture; className: string }>) {
  const { t, locale } = useTranslation();
  const take = picture.screens?.[locale];
  return (
    // A plain <img> in a <picture>: only one of the two takes is fetched, and next/image cannot choose between two frames.
    <picture>
      {take && <source media="(min-width: 40rem)" srcSet={take.wide} />}
      <img
        src={take?.phone ?? picture.src}
        alt={t.publicHome.alt[picture.id]}
        loading="lazy"
        decoding="async"
        className={cn("block w-full rounded-lg border border-border-default object-cover", className)}
      />
    </picture>
  );
}

/**
 * The Cinema Studio of the Media pack, before it exists (krizaka-internal#8613): its sentence, that it comes soon, its mock-up and its export.
 * Nothing to press and no date. Without its published pictures there is no section.
 */
export function CinemaStudio({
  views = sectionPictures("home", "cinematic"),
  exports = sectionPictures("home", "cinematic-export"),
}: Readonly<{ views?: readonly ShownPicture[]; exports?: readonly ShownPicture[] }>) {
  const { cinematic } = useTranslation().t.publicHome;
  const [view] = views;
  const [exported] = exports;
  if (!view) {
    return null;
  }
  return (
    <Section
      id="cinematic"
      reveal="section"
      className="public-home-cinematic"
      title={cinematic.title}
      lead={
        <>
          <span className="block">{cinematic.lead}</span>
          <span className="mt-2 block">{cinematic.soon}</span>
        </>
      }
    >
      <MockUpScreen picture={view} className="aspect-[1170/1640] sm:aspect-[16/10]" />
      <div className="mt-10 grid items-center gap-x-16 gap-y-8 md:mt-14 md:grid-cols-2">
        <p className="public-home-given m-0 max-w-[24ch] text-balance font-display font-semibold text-fg-title">
          {cinematic.export}
        </p>
        {exported && <MockUpScreen picture={exported} className="aspect-[1170/1418] sm:aspect-[60/47]" />}
      </div>
    </Section>
  );
}
