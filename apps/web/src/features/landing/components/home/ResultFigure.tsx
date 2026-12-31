"use client";

import { useCallback, useState } from "react";
import { cn } from "@krizaka/ui/cn";
import { useStillMotion } from "@/core/clips/usePlayback";
import { useTranslation } from "@/core/context/LocaleContext";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import { TypedSentence } from "@/features/landing/components/home/TypedSentence";
import type { ShownResult } from "@/features/landing/utils/home-results";

/**
 * One result of a Studio: the sentence given, large, is typed, then what came back appears. Under reduced motion both are there at once.
 * The sentence wraps plainly: `text-pretty` would move its last words from line to line while it is typed.
 */
export function ResultFigure({ result: { id, output } }: Readonly<{ result: ShownResult }>) {
  const { given, note } = useTranslation().t.publicHome.results.items[id];
  const isStill = useStillMotion();
  const [isTyped, setTyped] = useState(false);
  const showResult = useCallback(() => setTyped(true), []);
  const isShown = isStill || isTyped;
  const arrival = { "data-reveal": isTyped ? "rise" : undefined };
  return (
    <figure
      className="m-0 grid gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-2"
      data-testid={`result-${id}`}
    >
      <blockquote className="public-home-sentence m-0 text-wrap font-display font-semibold text-fg-title lg:self-end">
        {isStill ? given : <TypedSentence text={given} onTyped={showResult} />}
      </blockquote>
      <div
        {...arrival}
        className={cn(
          "relative aspect-[10/9] overflow-hidden rounded-xl bg-media sm:aspect-[5/4] lg:col-start-2 lg:row-span-2 lg:row-start-1",
          !isShown && "invisible",
        )}
        data-result-media
      >
        <ResultPicture picture={output} />
      </div>
      <figcaption {...arrival} className={cn("text-pretty text-body-sm text-fg-secondary", !isShown && "invisible")}>
        {note}
      </figcaption>
    </figure>
  );
}
