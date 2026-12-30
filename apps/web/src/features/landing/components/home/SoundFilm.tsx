"use client";

import { VideoPlayer } from "@krizaka/ui/video-player";
import type { ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { playerLabels } from "@/features/landing/components/home/player-labels";

/** A film with its sound: a player, started by a press, never by itself. */
export function SoundFilm({ film, title }: Readonly<{ film: ShownPicture; title: string }>) {
  const { player } = useTranslation().t.publicHome;
  return (
    <VideoPlayer
      src={film.sources?.mp4 ?? ""}
      poster={film.src}
      title={title}
      preload="none"
      labels={playerLabels(player)}
      className="rounded-lg"
    />
  );
}
