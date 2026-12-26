"use client";

import Image from "next/image";
import { cn } from "@krizaka/ui/cn";
import { PausableLoop } from "@krizaka/ui/pausable-loop";
import type { PictureId, ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";

/** The part of each picture that stays in view when its frame crops it. */
const FOCUS: Partial<Record<PictureId, string>> = {
  "cable-car": "object-[46%_50%]",
  "mini-ironing": "object-[50%_40%]",
  "still-table": "object-[42%_70%]",
  "mini-skating": "object-[52%_60%]",
  lamp: "object-[50%_60%]",
};

/**
 * A result filling its frame (`relative`, with its own ratio): the still, and over it the recording with its pause control. Under
 * reduced motion the still stays alone.
 */
export function ResultPicture({
  picture,
  describedBy,
  eager = false,
}: Readonly<{ picture: ShownPicture; describedBy?: string; eager?: boolean }>) {
  const { t } = useTranslation();
  const { alt, loop } = t.publicHome;
  const fit = cn("absolute inset-0 h-full w-full object-cover", FOCUS[picture.id]);
  return (
    <>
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
          describedBy={describedBy}
        />
      )}
    </>
  );
}
