"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@krizaka/ui/cn";
import { MediaCarousel } from "@krizaka/ui/media-carousel";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";

/** From this width a screen of the product is drawn as taken on a desktop: `40rem`, where the carousel's own frame widens. */
const WIDE = "(min-width: 40rem)";
const subscribe = (notify: () => void) => {
  const query = globalThis.matchMedia(WIDE);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const useWide = (): boolean =>
  useSyncExternalStore(
    subscribe,
    () => globalThis.matchMedia(WIDE).matches,
    () => true,
  );

/** Our films and the pictures made with Sovkora, one at a time, each with its credit: they turn by themselves, by swipe, by button or by arrow key. */
export function PictureCarousel({
  pictures = sectionPictures("home", "hero"),
  label,
  className,
}: Readonly<{ pictures?: ShownPicture[]; label?: string; className?: string }>) {
  const { t, locale } = useTranslation();
  const { alt, carousel, credit: credits } = t.publicHome;
  const frame = useWide() ? "wide" : "phone";
  if (pictures.length === 0) {
    return null;
  }
  return (
    <MediaCarousel
      autoplay
      data-testid="hero-results"
      className={cn("public-home-carousel", className)}
      ratio="var(--picture-ratio)"
      label={label ?? carousel.label}
      labels={carousel}
      caption="bar"
      slides={pictures.map(({ id, credit, seconds, src, sources, screens }) => ({
        id,
        src: screens?.[locale][frame] ?? src,
        alt: alt[id],
        caption: credits[credit],
        duration: seconds,
        video: sources,
      }))}
    />
  );
}
