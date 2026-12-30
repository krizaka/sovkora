"use client";

import { type ComponentType, useState, useSyncExternalStore } from "react";
import { cn } from "@krizaka/ui/cn";
import { MediaCarousel } from "@krizaka/ui/media-carousel";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";

/** From this width a screen of the product is drawn as taken on a desktop: `40rem`, where the carousel's own frame widens. */
const WIDE = "(min-width: 40rem)";
/** From this width a recording is played in 1920 pixels: the one in 1280 looks soft there. */
const LARGE = "(min-width: 1024px)";
const subscribeTo = (media: string) => (notify: () => void) => {
  const query = globalThis.matchMedia(media);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const [subscribeWide, subscribeLarge] = [subscribeTo(WIDE), subscribeTo(LARGE)];
const useWide = (): boolean =>
  useSyncExternalStore(
    subscribeWide,
    () => globalThis.matchMedia(WIDE).matches,
    () => true,
  );
/** Not large until the browser says so: a phone never asks for a large file. */
const useLarge = (): boolean =>
  useSyncExternalStore(
    subscribeLarge,
    () => globalThis.matchMedia(LARGE).matches,
    () => false,
  );
/** What a slide draws at this width. A size has its own id: the clip starts again when the window crosses the limit. */
const sized = ({ id, src, sources, large }: ShownPicture, isLarge: boolean) =>
  isLarge && large ? { id: `${id}-large`, src: large.src, video: large.sources } : { id, src, video: sources };

/** Our films and the pictures made with Sovkora, one at a time, each with its credit: they turn by themselves, by swipe, by button or by arrow key. */
export function PictureCarousel({
  pictures = sectionPictures("home", "hero"),
  label,
  className,
  beside: Beside,
}: Readonly<{
  pictures?: ShownPicture[];
  label?: string;
  className?: string;
  /** What is said beside the picture on screen: it changes with it. */
  beside?: ComponentType<{ picture: ShownPicture }>;
}>) {
  const { t, locale } = useTranslation();
  const { alt, carousel, credit: credits } = t.publicHome;
  const frame = useWide() ? "wide" : "phone";
  const isLarge = useLarge();
  const [active, setActive] = useState(0);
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
      onSlideChange={setActive}
      slides={pictures.map((picture) => {
        const slide = sized(picture, isLarge);
        return {
          ...slide,
          src: picture.screens?.[locale][frame] ?? slide.src,
          alt: alt[picture.id],
          caption: credits[picture.credit],
          duration: picture.seconds,
        };
      })}
    >
      {Beside && <Beside picture={pictures[active] ?? pictures[0]} />}
    </MediaCarousel>
  );
}
