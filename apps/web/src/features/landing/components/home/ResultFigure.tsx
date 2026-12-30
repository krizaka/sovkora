"use client";

import { useTranslation } from "@/core/context/LocaleContext";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import type { ShownResult } from "@/features/landing/utils/home-results";

/** One result of a Studio: the sentence given, large, then what came back. */
export function ResultFigure({ result: { id, output } }: Readonly<{ result: ShownResult }>) {
  const { given, note } = useTranslation().t.publicHome.results.items[id];
  return (
    <figure
      className="m-0 grid gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-2"
      data-testid={`result-${id}`}
    >
      <blockquote className="public-home-sentence m-0 text-pretty font-display font-semibold text-fg-title lg:self-end">
        {given}
      </blockquote>
      <div
        className="relative aspect-[10/9] overflow-hidden rounded-xl bg-media sm:aspect-[5/4] lg:col-start-2 lg:row-span-2 lg:row-start-1"
        data-result-media
      >
        <ResultPicture picture={output} />
      </div>
      <figcaption className="text-pretty text-body-sm text-fg-secondary">{note}</figcaption>
    </figure>
  );
}
