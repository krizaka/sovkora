"use client";

import { MediaPlayer } from "@krizaka/ui/media-player";
import type { ScreenTake, ShownFilm } from "@/core/clips/pictures";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import { playerLabels } from "@/features/landing/components/home/player-labels";

/** The whole film behind one button, over the foot of the picture: a press opens it with its sound, nothing of it is asked for before. */
export function FilmButton({
  film,
  screen,
  title,
  onOpenChange,
}: Readonly<{
  film: ShownFilm;
  /** Upright for a phone, lying for a desktop. */
  screen: keyof ScreenTake;
  title: string;
  onOpenChange: (open: boolean) => void;
}>) {
  const { t, locale } = useTranslation();
  const { film: words, player } = t.publicHome;
  const isPhone = screen === "phone";
  return (
    <div className="public-home-film">
      <MediaPlayer
        {...film.takes[locale][screen]}
        mode="lightbox"
        vertical={isPhone}
        ratio={isPhone ? "9 / 16" : "1920 / 804"}
        title={title}
        labels={playerLabels(player)}
        closeLabel={words.close}
        onOpenChange={onOpenChange}
        trigger={(open) => (
          <button
            type="button"
            onClick={open}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-scrim-strong px-4 text-body-md font-semibold text-fg-on-media transition-colors hover:bg-scrim focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
          >
            <svg aria-hidden viewBox="0 0 12 14" className="h-3.5 w-3 fill-current">
              <path d="M0 0v14l12-7z" />
            </svg>
            {fill(words.open, { seconds: film.seconds })}
          </button>
        )}
      />
    </div>
  );
}
