"use client";

import { useTranslation } from "@/core/context/LocaleContext";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import type { ShownResult } from "@/features/landing/utils/home-results";

/** One result of a Studio: the sentence given, large, then what came back. */
export function ResultFigure({ result: { id, output } }: Readonly<{ result: ShownResult }>) {
  const { given, note } = useTranslation().t.publicHome.results.items[id];
  return (
    <figure
      className="m-0 grid items-center gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]"
      data-testid={`result-${id}`}
    >
      <figcaption>
        <blockquote className="public-home-sentence m-0 text-pretty font-display font-semibold text-fg-title">
          {given}
        </blockquote>
        <p className="m-0 mt-3 text-pretty text-body-sm text-fg-secondary">{note}</p>
      </figcaption>
      <div className="relative aspect-square overflow-hidden rounded-xl bg-media sm:aspect-[5/4]" data-result-media>
        <ResultPicture picture={output} />
      </div>
    </figure>
  );
}
