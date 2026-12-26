"use client";

import Link from "next/link";
import { SiteFooter } from "@krizaka/ui/site-footer";
import { SkipLink } from "@krizaka/ui/skip-link";
import { familyLabels } from "@krizaka/ui/sites";
import { useTranslation } from "@/core/context/LocaleContext";
import { LandingNav } from "@/features/landing/components/LandingNav";
import { publicFooter } from "@/features/landing/utils/public-footer";
import "@/features/landing/public-home.css";

/** The frame of the public home and of the packs page, the same on dev and on the export: the bar, the page, the footer. */
export function PublicFrame({ onHome, children }: Readonly<{ onHome: boolean; children: React.ReactNode }>) {
  const { t, locale } = useTranslation();
  return (
    <div className="public-home bg-surface-0 text-fg">
      <SkipLink href="#main">{t.publicHome.skip}</SkipLink>
      <LandingNav onHome={onHome} />
      <main id="main">{children}</main>
      <SiteFooter
        current="sovkora"
        labels={familyLabels[locale]}
        config={publicFooter(locale, t.landing.footer)}
        linkAs={Link}
      />
    </div>
  );
}
