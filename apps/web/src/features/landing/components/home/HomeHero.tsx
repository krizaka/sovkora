"use client";

import { Button } from "@krizaka/ui/button";
import { cn } from "@krizaka/ui/cn";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { filmInTurn, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { ContactButton } from "@/features/landing/components/home/ContactButton";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";

/** How long each entry stays, in seconds: the brand film's loop, another recording, a still. */
const PACE = { film: 6, recording: 4, still: 3.5 };
const paceOf = (picture: ShownPicture) => {
  if (filmInTurn(picture)) {
    return PACE.film;
  }
  return picture.sources ? PACE.recording : PACE.still;
};

/** What a Studio is, then one main action and the way to the Studios. */
function Introduction({ className }: Readonly<{ className: string }>) {
  const { hero } = useTranslation().t.publicHome;
  return (
    <div className={cn("max-w-[31rem] flex-col items-start gap-6", className)}>
      <p className="public-home-lead m-0 text-pretty text-fg-secondary">{hero.lead}</p>
      <p className="m-0 flex flex-wrap items-center gap-3">
        <ContactButton />
        <Button asChild variant="ghost" size="lg">
          <a href="#studios">{hero.studios}</a>
        </Button>
      </p>
    </div>
  );
}

/**
 * The first screen: the two sentences, then our films and the pictures the Studios made. The introduction stands beside the title on a
 * desktop and under the pictures on a phone: written at both places and drawn at one, so it is read where it is seen.
 */
export function HomeHero() {
  const { t } = useTranslation();
  const { hero } = t.publicHome;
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
        aside={<Introduction className="hidden sm:flex" />}
      />
      <Page className="public-home-results pt-4 sm:pt-8 lg:pt-12">
        <PictureCarousel dwell={paceOf} />
        <Introduction className="mt-6 flex sm:hidden" />
      </Page>
    </>
  );
}
