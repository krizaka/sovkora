"use client";

import Link from "next/link";
import { textLinkClass } from "@krizaka/ui/button/text-link";
import { cn } from "@krizaka/ui/cn";
import { Page } from "@krizaka/ui/page";
import { PageHero } from "@krizaka/ui/page-hero";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import { PublicFrame } from "@/features/landing/components/home/PublicFrame";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import { SoundFilm } from "@/features/landing/components/home/SoundFilm";
import { packResult, resultPicture } from "@/features/landing/utils/pack-results";
import type { PublicPackId } from "@/features/landing/utils/public-packs";
import { PACKS_PATH } from "@/features/landing/utils/site-nav";

const LINK = cn(textLinkClass, "inline-flex min-h-11 items-center font-semibold underline");

/** A pack's recorded result (`/catalogue/<pack>`): the piece first, whole, then the sentence, the model and the time of its run. */
export function PackResultPage({ pack }: Readonly<{ pack: PublicPackId }>) {
  const { t } = useTranslation();
  const { alt, packs } = t.publicHome;
  const result = packResult(pack);
  const picture = result && resultPicture(result);
  if (!result || !picture) {
    return null;
  }
  const words = packs.result;
  const minutes = Math.floor(result.seconds / 60);
  const facts = [
    { name: words.sentence, value: result.sentence, lang: result.sentenceLang },
    { name: words.model, value: result.model },
    { name: words.time, value: fill(words.duration, { minutes, seconds: result.seconds % 60 }) },
  ];
  return (
    <PublicFrame onHome={false}>
      <PageHero backdrop="none" className="public-home-hero" title={packs.items[pack].name} lead={alt[picture.id]} />
      <Page className="pt-6 pb-20 lg:pt-8">
        <div data-testid="pack-result">
          {picture.sources ? (
            <SoundFilm film={picture} title={alt[picture.id]} />
          ) : (
            <div className="relative aspect-video overflow-hidden rounded-lg bg-surface-2">
              <ResultPicture picture={picture} eager />
            </div>
          )}
        </div>
        <dl className="m-0 mt-6 border-b border-border-default">
          {facts.map(({ name, value, lang }) => (
            <div key={name} className="grid gap-1 border-t border-border-default py-4 sm:grid-cols-[10rem_1fr]">
              <dt className="text-body-sm text-fg-secondary">{name}</dt>
              <dd lang={lang} className="m-0 text-pretty text-body-lg text-fg">
                {value}
              </dd>
            </div>
          ))}
        </dl>
        <p className="m-0 mt-4 flex flex-wrap gap-x-8 gap-y-1">
          <a href={picture.sources?.mp4 ?? picture.src} className={LINK}>
            {words.file}
          </a>
          <Link href={PACKS_PATH} className={LINK}>
            {packs.all}
          </Link>
        </p>
      </Page>
    </PublicFrame>
  );
}
