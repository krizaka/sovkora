"use client";

import Link from "next/link";
import { useRef } from "react";
import { textLinkClass } from "@krizaka/ui/button/text-link";
import { cn } from "@krizaka/ui/cn";
import { Section } from "@krizaka/ui/page";
import { Tabs } from "@krizaka/ui/tabs";
import { useTranslation } from "@/core/context/LocaleContext";
import { ResultFigure } from "@/features/landing/components/home/ResultFigure";
import { type ShownResult, shownResults } from "@/features/landing/utils/home-results";
import { PACKS_PATH } from "@/features/landing/utils/site-nav";

/**
 * The list stands under the result: a press on it brings the picture back under the bar when it has left the screen, the one
 * already shown included. It reads the press and not the click: the panel changes on the press, and the page can move under the
 * finger before the click. Nothing moves for the keyboard, whose focus stays in view.
 */
function showPicked(panels: HTMLElement | null) {
  requestAnimationFrame(() => {
    const media = panels?.querySelector("[role=tabpanel]:not([hidden]) [data-result-media]");
    const bar = document.querySelector("header")?.getBoundingClientRect().bottom ?? 0;
    if (media && media.getBoundingClientRect().top < bar) {
      media.scrollIntoView({ block: "start" });
    }
  });
}

/**
 * What the Studios made, the one place of the page that shows it: the sentence given, then its real result, one at a time, picked
 * from the list, which arrives by itself: a pick never makes it arrive again. A result without its real files is not in the list; without any result there is no section.
 */
export function StudioResults({ results = shownResults() }: Readonly<{ results?: readonly ShownResult[] }>) {
  const { results: words, credit, packs } = useTranslation().t.publicHome;
  const panels = useRef<HTMLDivElement>(null);
  if (results.length === 0) {
    return null;
  }
  return (
    <Section id="studios" reveal="section" title={words.title} lead={`${credit["made-in-sovkora"]}.`}>
      {/* @ephemeral: the result looked at in the home's illustration, not a view of the page someone links to */}
      <Tabs.Root defaultValue={results[0].id}>
        <div ref={panels}>
          {results.map((result) => (
            <Tabs.Content key={result.id} value={result.id}>
              <ResultFigure result={result} />
            </Tabs.Content>
          ))}
        </div>
        <Tabs.List
          aria-label={words.label}
          data-reveal="rise"
          className="public-home-picks mt-6"
          onMouseDown={() => showPicked(panels.current)}
        >
          {results.map(({ id }) => (
            <Tabs.Trigger key={id} value={id} description={words.items[id].kind}>
              {words.items[id].name}
            </Tabs.Trigger>
          ))}
        </Tabs.List>
      </Tabs.Root>
      <p className="m-0 mt-6 flex flex-wrap items-center gap-x-2 text-pretty text-body-sm text-fg-secondary">
        {packs.short}
        <Link href={PACKS_PATH} className={cn(textLinkClass, "inline-flex min-h-11 items-center underline")}>
          {packs.all}
        </Link>
      </p>
    </Section>
  );
}
