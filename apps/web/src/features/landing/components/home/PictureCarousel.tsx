"use client";

import { type ComponentType, useState, useSyncExternalStore } from "react";
import { cn } from "@krizaka/ui/cn";
import { MediaCarousel } from "@krizaka/ui/media-carousel";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { FilmButton } from "@/features/landing/components/home/FilmButton";

/** From this width a picture is drawn for a desktop: `40rem`, where the carousel's own frame widens. */
const WIDE = "(min-width: 40rem)";
/** From this width a recording is played in 1920 pixels: the one in 1280 looks soft there. */
const LARGE = "(min-width: 1024px)";
const subscribeTo = (media: string) => (notify: () => void) => {
  const query = globalThis.matchMedia(media);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const [subscribeWide, subscribeLarge] = [subscribeTo(WIDE), subscribeTo(LARGE)];
/** Neither wide nor large until the browser says so: a phone never asks for the file of a larger screen. */
const onServer = () => false;
const useWide = () => useSyncExternalStore(subscribeWide, () => globalThis.matchMedia(WIDE).matches, onServer);
const useLarge = () => useSyncExternalStore(subscribeLarge, () => globalThis.matchMedia(LARGE).matches, onServer);

/** What a slide draws at this width. A size has its own id: the clip starts again when the window crosses the limit. */
function sized({ id, src, sources, large, phone }: ShownPicture, isWide: boolean, isLarge: boolean) {
  if (!isWide && phone) {
    return { id: `${id}-phone`, src: phone.src, video: phone.sources };
  }
  return isLarge && large ? { id: `${id}-large`, src: large.src, video: large.sources } : { id, src, video: sources };
}

/** Our films and the pictures made with Sovkora, one at a time, each with its credit: they turn by themselves, by swipe, by button or by arrow key. */
export function PictureCarousel({
  pictures = sectionPictures("home", "hero"),
  label,
  className,
  dwell,
  beside: Beside,
}: Readonly<{
  pictures?: ShownPicture[];
  label?: string;
  className?: string;
  /** How long a picture stays on screen, in seconds; the carousel's own pace without it. */
  dwell?: (picture: ShownPicture) => number;
  /** What is said beside the picture on screen: it changes with it. */
  beside?: ComponentType<{ picture: ShownPicture }>;
}>) {
  const { t, locale } = useTranslation();
  const { alt, carousel, credit: credits } = t.publicHome;
  const [isWide, isLarge] = [useWide(), useLarge()];
  const frame = isWide ? "wide" : "phone";
  const [active, setActive] = useState(0);
  // The pictures wait while a film is open: its button would leave with its entry, and the film with it.
  const [isWatching, setWatching] = useState(false);
  if (pictures.length === 0) {
    return null;
  }
  const picture = pictures[active] ?? pictures[0];
  const seconds = dwell?.(picture);
  const pace = seconds ? { minDwell: seconds, maxDwell: seconds } : true;
  return (
    <MediaCarousel
      autoplay={!isWatching && pace}
      data-testid="hero-results"
      className={cn("public-home-carousel", className)}
      ratio="var(--picture-ratio)"
      label={label ?? carousel.label}
      labels={carousel}
      caption="bar"
      onSlideChange={setActive}
      slides={pictures.map((shown) => {
        const slide = sized(shown, isWide, isLarge);
        return {
          ...slide,
          src: shown.screens?.[locale][frame] ?? slide.src,
          alt: alt[shown.id],
          caption: credits[shown.credit],
          duration: shown.seconds,
        };
      })}
    >
      {picture.film && (
        <FilmButton film={picture.film} screen={frame} title={alt[picture.id]} onOpenChange={setWatching} />
      )}
      {Beside && <Beside picture={picture} />}
    </MediaCarousel>
  );
}
