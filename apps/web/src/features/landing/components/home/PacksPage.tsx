"use client";

import Link from "next/link";
import { textLinkClass } from "@krizaka/ui/button/text-link";
import { Card } from "@krizaka/ui/card";
import { CardGrid } from "@krizaka/ui/card-grid";
import { cn } from "@krizaka/ui/cn";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { PictureCarousel } from "@/features/landing/components/home/PictureCarousel";
import { PublicFrame } from "@/features/landing/components/home/PublicFrame";
import { PACK_RESULTS, packResultPath } from "@/features/landing/utils/pack-results";
import { PUBLIC_PACKS, type PublicPackId } from "@/features/landing/utils/public-packs";

/** Choose, run, check: the three steps, numbered. */
function Steps() {
  const { t } = useTranslation();
  return (
    <ol className="m-0 w-full list-none border-b border-border-default p-0">
      {t.publicHome.packs.page.steps.map((step, i) => (
        <li key={step.title} className="grid grid-cols-[2.25rem_1fr] border-t border-border-default py-4">
          <span aria-hidden className="font-display text-title-md text-fg-accent">
            {i + 1}
          </span>
          <span>
            <b className="block text-body-lg font-semibold text-fg-title">{step.title}</b>
            <span className="text-body-md text-fg-secondary">{step.text}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** One pack: its name and one or two of its Studios. Its last line leads to its recorded result, when it has one. */
function PackCard({ id }: Readonly<{ id: PublicPackId }>) {
  const { t } = useTranslation();
  const { items, result } = t.publicHome.packs;
  const path = packResultPath(id);
  return (
    <Card.Root radius="lg" className="flex h-full flex-col gap-4 p-6">
      <h2 className="m-0 font-display text-title-md text-fg-title">{items[id].name}</h2>
      <ul className="m-0 grid list-none gap-3 p-0">
        {items[id].studios.map((studio) => (
          <li key={studio.name}>
            <b className="block text-body-md font-semibold text-fg">{studio.name}</b>
            <span className="text-pretty text-body-sm text-fg">{studio.line}</span>
          </li>
        ))}
      </ul>
      {path && (
        <Link
          href={path}
          aria-label={`${result.see}: ${items[id].name}`}
          className={cn(
            textLinkClass,
            "mt-auto flex min-h-11 items-center border-t border-border-default pt-3 font-semibold underline",
          )}
        >
          {result.see}
        </Link>
      )}
    </Card.Root>
  );
}

/** On a desktop, the name of the pack on screen and what the page says of its picture, in the room beside it. */
function PackBeside({ picture }: Readonly<{ picture: ShownPicture }>) {
  const { cinematic, credit, packs } = useTranslation().t.publicHome;
  const result = PACK_RESULTS.find(({ output }) => output === picture.id);
  return (
    <div className="public-packs-beside hidden lg:block">
      <h2 className="m-0 text-balance font-display text-title-lg text-fg-title">
        {result ? packs.items[result.pack].name : cinematic.title}
      </h2>
      <p className="m-0 mt-3 text-pretty text-body-lg text-fg-secondary">{credit[picture.credit]}</p>
    </div>
  );
}

/** The packs of the catalogue (`/catalogue`): the pack that is coming and the results of the others, what a pack is, how it is used, and the Studios of each. */
export function PacksPage() {
  const { t } = useTranslation();
  const { carousel, page, title } = t.publicHome.packs;
  return (
    <PublicFrame onHome={false}>
      <PageHero
        backdrop="none"
        className="public-home-hero public-packs-hero"
        asideOn="after"
        title={page.title}
        lead={page.lead}
        aside={<Steps />}
      />
      <Page className="pt-10 pb-20 lg:pt-14">
        <PictureCarousel
          pictures={sectionPictures("packs", "packs")}
          label={carousel}
          className="public-packs-carousel mb-10 lg:mb-14"
          beside={(picture) => <PackBeside picture={picture} />}
        />
        <CardGrid as="ul" aria-label={title} min={330}>
          {PUBLIC_PACKS.map((pack) => (
            <PackCard key={pack.id} {...pack} />
          ))}
        </CardGrid>
        <p className="m-0 mt-5 text-pretty text-body-sm text-fg-secondary">{page.note}</p>
      </Page>
    </PublicFrame>
  );
}
