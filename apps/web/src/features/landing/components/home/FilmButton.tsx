"use client";

import { Button } from "@krizaka/ui/button";
import { MediaPlayer } from "@krizaka/ui/media-player";
import type { ScreenTake, ShownFilm } from "@/core/clips/pictures";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import { playerLabels } from "@/features/landing/components/home/player-labels";

/** The button that opens the film, with these words. */
const openWith = (words: string) =>
  function OpenFilm(open: () => void) {
    return (
      <Button size="lg" onClick={open} className="border-transparent bg-scrim-strong text-fg-on-media hover:bg-scrim">
        <svg aria-hidden viewBox="0 0 12 14" className="h-3.5 w-3 fill-current">
          <path d="M0 0v14l12-7z" />
        </svg>
        {words}
      </Button>
    );
  };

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
        trigger={openWith(fill(words.open, { seconds: film.seconds }))}
      />
    </div>
  );
}
