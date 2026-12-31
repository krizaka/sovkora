"use client";

import Image from "next/image";
import { cn } from "@krizaka/ui/cn";
import { PausableLoop } from "@krizaka/ui/pausable-loop";
import { useRefusedPlay } from "@/core/clips/refused-play";
import type { PictureId, ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { PlayHeld } from "@/features/landing/components/home/PlayHeld";

/** The part of each picture that stays in view when its frame crops it. */
const FOCUS: Partial<Record<PictureId, string>> = {
  "cable-car": "object-[46%_50%]",
  "old-port": "object-[30%_50%]",
};

/**
 * A result filling its frame (`relative`, with its own ratio): the still, and over it the recording with its pause control. Under
 * reduced motion the still stays alone. A recording the browser would not start has a play button instead of its pause control.
 */
export function ResultPicture({ picture, eager = false }: Readonly<{ picture: ShownPicture; eager?: boolean }>) {
  const { t } = useTranslation();
  const { alt, loop } = t.publicHome;
  const { isHeld, frame } = useRefusedPlay(picture.sources && picture.id);
  const fit = cn("absolute inset-0 h-full w-full object-cover", FOCUS[picture.id]);
  return (
    <div {...frame} className="absolute inset-0 data-held:[&>button]:hidden">
      <Image
        src={picture.src}
        alt={alt[picture.id]}
        width={1280}
        height={720}
        unoptimized
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        className={fit}
      />
      {picture.sources && (
        <PausableLoop
          sources={picture.sources}
          poster={picture.src}
          labels={loop}
          className={fit}
          control="bottom-end"
        />
      )}
      {isHeld && <PlayHeld className="inset-0" />}
    </div>
  );
}
