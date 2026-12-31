"use client";

import { type ComponentType, useState } from "react";
import { cn } from "@krizaka/ui/cn";
import { MediaCarousel } from "@krizaka/ui/media-carousel";
import { filmInTurn, sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { FilmButton } from "@/features/landing/components/home/FilmButton";
import { useLarge, useWide } from "@/features/landing/utils/screen";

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
  // Behind an open film the pictures wait, as stills: its button would leave with its entry, and the film with it.
  const [isWatching, setWatching] = useState(false);
  if (pictures.length === 0) {
    return null;
  }
  const picture = pictures[active] ?? pictures[0];
  const film = filmInTurn(picture);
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
          video: isWatching ? undefined : slide.video,
          alt: alt[shown.id],
          caption: credits[shown.credit],
          duration: shown.seconds,
        };
      })}
    >
      {film && <FilmButton film={film} screen={frame} title={alt[picture.id]} onOpenChange={setWatching} />}
      {Beside && <Beside picture={picture} />}
    </MediaCarousel>
  );
}
