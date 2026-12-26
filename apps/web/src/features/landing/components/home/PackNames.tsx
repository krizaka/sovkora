"use client";

import Link from "next/link";
import { textLinkClass } from "@krizaka/ui/button/text-link";
import { cn } from "@krizaka/ui/cn";
import { useTranslation } from "@/core/context/LocaleContext";
import { PUBLIC_PACKS } from "@/features/landing/utils/public-packs";
import { PACKS_PATH } from "@/features/landing/utils/site-nav";

const DOT = "size-1.5 shrink-0 -translate-y-0.5 rounded-full";

/** The packs of the catalogue by name, a dot on those whose result exists, and the way to their page. */
export function PackNames() {
  const { t } = useTranslation();
  const { packs } = t.publicHome;
  return (
    <section className="border-t border-border-default pt-6" aria-labelledby="home-packs">
      <h3 id="home-packs" className="m-0 font-display text-title-md text-fg-title">
        {packs.title}
      </h3>
      <p className="m-0 mt-2 text-pretty text-body-sm text-fg-secondary">{packs.short}</p>
      <ul className="m-0 mt-4 list-none p-0">
        {PUBLIC_PACKS.map(({ id, real }) => (
          <li key={id} className="flex items-baseline gap-2 py-1.5 text-body-md text-fg">
            <span aria-hidden className={cn(DOT, real ? "bg-fg-accent" : "bg-transparent")} />
            <span>{packs.items[id].name}</span>
            {real && <span className="sr-only">({packs.page.real})</span>}
          </li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
        <p aria-hidden className="m-0 flex items-baseline gap-2 text-body-sm text-fg-secondary">
          <span className={cn(DOT, "bg-fg-accent")} />
          {packs.dot}
        </p>
        <Link
          href={PACKS_PATH}
          className={cn(textLinkClass, "inline-flex min-h-11 items-center font-semibold underline")}
        >
          {packs.all}
        </Link>
      </div>
    </section>
  );
}
