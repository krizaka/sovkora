"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { SovkoraLogo } from "@krizaka/ui";
import { NavBar } from "@krizaka/ui/nav-bar";
import { ThemeToggle } from "@krizaka/ui/theme";
import { BarActions } from "@/features/landing/components/BarActions";
import { useLanguageSwitch } from "@/components/LocaleSwitch";
import { useBrand } from "@/core/context/BrandContext";
import { useTranslation } from "@/core/context/LocaleContext";
import { NAV_ENTRIES, entryHref, navActive } from "@/features/landing/utils/site-nav";

/**
 * The bar of the public pages (`site-nav.ts`): the mark and the name lead home, then the Studios and the packs; on the right the
 * theme, the language and, on the dev app only, the way into it (BarActions). A phone keeps the theme and the language in the bar
 * and the links in its panel. `onHome` is false off the home page, where the anchor leads back to its section.
 */
export function LandingNav({ onHome = true }: Readonly<{ onHome?: boolean }>) {
  const { t } = useTranslation();
  const n = t.landing.nav;
  const language = useLanguageSwitch(n.langLabel);
  const brand = useBrand();
  const active = navActive(usePathname());
  const entries = NAV_ENTRIES.map((e) => ({
    id: e.id,
    href: entryHref(e, onHome),
    label: n[e.id],
    active: active === e.id,
  }));
  // A switch, not an object keyed by the modes: the UI ratchet counts a key named like the Tailwind variant.
  const themeLabel = (mode: "dark" | "light" | "system") => {
    switch (mode) {
      case "dark":
        return t.header.themeDark;
      case "light":
        return t.header.themeLight;
      default:
        return t.header.themeSystem;
    }
  };

  return (
    <div className="pointer-events-none sticky top-0 z-40 px-3 pt-3">
      <NavBar.Root label={brand} className="pointer-events-auto mx-auto max-w-[calc(var(--kz-page-max,72rem)+2.5rem)]">
        <NavBar.Brand asChild>
          <Link href="/" aria-label={n.home}>
            <SovkoraLogo size={26} />
            <span>{brand}</span>
          </Link>
        </NavBar.Brand>

        <NavBar.Items>
          {entries.map((e) => (
            <NavBar.Link key={e.id} asChild active={e.active}>
              <Link href={e.href}>{e.label}</Link>
            </NavBar.Link>
          ))}
        </NavBar.Items>

        <NavBar.Actions className="gap-1">
          <ThemeToggle variant="ghost" label={themeLabel} />
          <NavBar.Language {...language} />
          <BarActions placement="bar" />

          <NavBar.Mobile
            openLabel={n.openMenu}
            closeLabel={n.closeMenu}
            className="max-h-[calc(100dvh-6rem)] gap-1 overflow-y-auto overscroll-contain p-3"
          >
            {entries.map((e) => (
              <NavBar.MobileLink key={e.id} asChild active={e.active}>
                <Link href={e.href}>{e.label}</Link>
              </NavBar.MobileLink>
            ))}
            <BarActions placement="panel" />
          </NavBar.Mobile>
        </NavBar.Actions>
      </NavBar.Root>
    </div>
  );
}
