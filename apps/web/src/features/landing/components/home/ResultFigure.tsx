"use client";

import Image from "next/image";
import { VideoPlayer } from "@krizaka/ui/video-player";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import type { ShownResult } from "@/features/landing/utils/home-results";

const LABEL = "min-w-14 pt-0.5 text-body-sm text-fg-secondary";

/** The result with its sound: a player, started by a press, never by itself. */
function ResultPlayer({ result: { id, output } }: Readonly<{ result: ShownResult }>) {
  const { t } = useTranslation();
  const { alt, player, studios } = t.publicHome;
  return (
    <VideoPlayer
      src={output.sources?.mp4 ?? ""}
      poster={output.src}
      title={`${studios[id]} · ${alt[output.id]}`}
      preload="none"
      labels={{
        ...player,
        speed: (rate) => fill(player.speed, { rate }),
        captions: () => "",
        time: (time, duration) => fill(player.time, { time, duration }),
      }}
      className="rounded-lg"
    />
  );
}

/** One result of a Studio: what was given, the result, and its name. */
export function ResultFigure({ result }: Readonly<{ result: ShownResult }>) {
  const { t } = useTranslation();
  const { alt, results } = t.publicHome;
  const words = results.items[result.id];
  const note = "note" in words ? words.note : undefined;
  return (
    <figure className="m-0 flex flex-col gap-4" data-testid={`result-${result.id}`}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 lg:min-h-22">
        <span className={LABEL}>{results.given}</span>
        {result.input ? (
          <div className="flex flex-col gap-2">
            <Image
              src={result.input.src}
              alt={alt[result.input.id]}
              width={1280}
              height={720}
              loading="lazy"
              unoptimized
              className="aspect-video h-auto w-36 rounded-sm object-cover"
            />
            <p className="m-0 text-body-sm text-fg-secondary">{words.given}</p>
          </div>
        ) : (
          <div className="flex flex-col gap-1">
            <blockquote
              lang={result.typedIn}
              className="public-home-given m-0 text-pretty font-display font-semibold text-fg-title"
            >
              {words.given}
            </blockquote>
            {note && <p className="m-0 text-body-sm text-fg-secondary">{note}</p>}
          </div>
        )}
      </div>
      {result.sound ? (
        <ResultPlayer result={result} />
      ) : (
        <div className="relative aspect-[16/10] overflow-hidden rounded-lg bg-surface-2">
          <ResultPicture picture={result.output} />
        </div>
      )}
      <figcaption className="flex items-baseline gap-4 text-body-sm text-fg-secondary">
        <span className={LABEL}>{results.got}</span> <span>{words.got}</span>
      </figcaption>
    </figure>
  );
}
