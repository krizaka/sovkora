"use client";

import { MediaCarousel } from "@krizaka/ui/media-carousel";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";

/** Our films and the pictures made with Sovkora, one at a time, each with its credit: they turn by themselves, by swipe, by button or by arrow key. */
export function PictureCarousel({
  pictures = sectionPictures("home", "hero"),
}: Readonly<{ pictures?: ShownPicture[] }>) {
  const { alt, carousel, credit: credits } = useTranslation().t.publicHome;
  if (pictures.length === 0) {
    return null;
  }
  return (
    <MediaCarousel
      autoplay
      data-testid="hero-results"
      className="public-home-carousel"
      ratio="var(--picture-ratio)"
      label={carousel.label}
      labels={carousel}
      caption="bar"
      slides={pictures.map(({ id, credit, seconds, src, sources }) => ({
        id,
        src,
        alt: alt[id],
        caption: credits[credit],
        duration: seconds,
        video: sources,
      }))}
    />
  );
}
