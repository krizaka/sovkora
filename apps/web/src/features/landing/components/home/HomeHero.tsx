"use client";

import { Button } from "@krizaka/ui/button";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { useTranslation } from "@/core/context/LocaleContext";
import { ContactButton } from "@/features/landing/components/home/ContactButton";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";

/** The first screen: the two sentences, one main action, and the pictures the Studios made. */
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
        <PictureCarousel />
        <p className="m-0 mt-4 text-body-sm text-fg-secondary">{hero.legend}</p>
      </Page>
    </>
  );
}
