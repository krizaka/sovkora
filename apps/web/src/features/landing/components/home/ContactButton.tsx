"use client";

import { Button } from "@krizaka/ui/button";
import { contactUrl } from "@/core/config/contact";
import { useTranslation } from "@/core/context/LocaleContext";

/** The public pages' one main action: Krizaka's contact form, in the page's language (sign-up is closed). */
export function ContactButton() {
  const { t, locale } = useTranslation();
  return (
    <Button asChild variant="primary" size="lg">
      <a href={contactUrl(locale)}>{t.publicHome.hero.contact}</a>
    </Button>
  );
}
