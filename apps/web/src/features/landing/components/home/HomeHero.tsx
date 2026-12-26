"use client";

import { Button } from "@krizaka/ui/button";
import { cn } from "@krizaka/ui/cn";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { type PictureId, sectionPictures } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import type { PublicHomeDictionary } from "@/core/context/translations.publicHome";
import { ContactButton } from "@/features/landing/components/home/ContactButton";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";

/** The Studio that made each picture of the first screen. */
const MADE_BY: Partial<Record<PictureId, keyof PublicHomeDictionary["studios"]>> = {
  "cable-car": "video",
  "mini-ironing": "miniature",
  "still-table": "still",
};

/** The three frames: one wide with its two neighbours stacked beside it, one under the other on a phone. */
const FRAMES = [
  "aspect-square sm:col-start-1 sm:row-span-2 sm:aspect-video",
  "aspect-[16/10] sm:aspect-auto",
  "aspect-[4/5] sm:aspect-auto",
];

/** The first screen: the two sentences, one main action, and three results the Studios made. */
export function HomeHero() {
  const { t } = useTranslation();
  const { hero, studios } = t.publicHome;
  const pictures = sectionPictures("home", "hero").slice(0, FRAMES.length);
  return (
    <>
      <PageHero
        backdrop="none"
        className="public-home-hero"
        asideOn="after"
        title={
          <>
            <span className="block">{hero.title1}</span> <span className="block">{hero.title2}</span>
          </>
        }
        aside={
          <div className="flex max-w-[31rem] flex-col items-start gap-6">
            <p className="public-home-lead m-0 text-pretty text-fg-secondary">{hero.lead}</p>
            <p className="m-0 flex flex-wrap items-center gap-3">
              <ContactButton />
              <Button asChild variant="ghost" size="lg">
                <a href="#studios">{hero.studios}</a>
              </Button>
            </p>
          </div>
        }
      />
      <Page className="public-home-results pt-8 lg:pt-12">
        <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-[2fr_1fr] sm:grid-rows-2" data-testid="hero-results">
          {pictures.map((picture, i) => {
            const studio = MADE_BY[picture.id];
            const label = `hero-${picture.id}`;
            return (
              <li key={picture.id} className={cn("relative overflow-hidden rounded-lg bg-surface-2", FRAMES[i])}>
                <ResultPicture picture={picture} describedBy={label} eager={i === 0} />
                {studio && (
                  <span
                    id={label}
                    className="absolute bottom-2.5 left-2.5 z-10 rounded-sm bg-scrim-strong px-2 py-1 text-caption text-fg-on-media"
                  >
                    {studios[studio]}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
        <p className="m-0 mt-4 text-body-sm text-fg-secondary">{hero.legend}</p>
      </Page>
    </>
  );
}
