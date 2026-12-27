"use client";

import { useRef } from "react";
import { Section } from "@krizaka/ui/page";
import { Tabs } from "@krizaka/ui/tabs";
import { useTranslation } from "@/core/context/LocaleContext";
import { PackNames } from "@/features/landing/components/home/PackNames";
import { ResultFigure } from "@/features/landing/components/home/ResultFigure";
import { type ShownResult, shownResults } from "@/features/landing/utils/home-results";

/**
 * On a phone the list stands under the picture: a press on it brings the result back under the bar, the one already shown included.
 * It reads the press and not the click: the panel changes on the press, and the page can move under the finger before the click.
 * Nothing moves when the list is beside the picture, nor for the keyboard, whose focus stays in view.
 */
function showPicked(list: HTMLElement, panels: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (panels && list.getBoundingClientRect().top >= panels.getBoundingClientRect().bottom) {
      panels.scrollIntoView({ block: "start" });
    }
  });
}

/**
 * What the Studios made: one result at a time, picked from the list, what was given above what came back; the packs under the
 * list. A result without its real files is not in the list; without any result there is no section.
 */
export function StudioResults({ results = shownResults() }: Readonly<{ results?: readonly ShownResult[] }>) {
  const { t } = useTranslation();
  const { results: words, studios } = t.publicHome;
  const panels = useRef<HTMLDivElement>(null);
  if (results.length === 0) {
    return null;
  }
  return (
    <Section id="studios" title={words.title}>
      {/* @ephemeral: the result looked at in the home's illustration, not a view of the page someone links to */}
      <Tabs.Root
        orientation="vertical"
        defaultValue={results[0].id}
        className="grid! grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]"
      >
        {/* One cell for every panel, so the list keeps its place whichever is shown. */}
        <div ref={panels} className="min-w-0 scroll-mt-24">
          {results.map((result) => (
            <Tabs.Content key={result.id} value={result.id}>
              <ResultFigure result={result} />
            </Tabs.Content>
          ))}
        </div>
        <div className="flex min-w-0 flex-col gap-8">
          <Tabs.List
            aria-label={words.label}
            className="public-home-picks gap-0"
            onMouseDown={(press) => showPicked(press.currentTarget, panels.current)}
          >
            {results.map(({ id }) => (
              <Tabs.Trigger key={id} value={id} description={words.items[id].kind}>
                {studios[id]}
              </Tabs.Trigger>
            ))}
          </Tabs.List>
          <PackNames />
        </div>
      </Tabs.Root>
    </Section>
  );
}
