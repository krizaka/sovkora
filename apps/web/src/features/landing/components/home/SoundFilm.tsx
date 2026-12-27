"use client";

import { VideoPlayer } from "@krizaka/ui/video-player";
import type { ShownPicture } from "@/core/clips/pictures";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";

/** A film with its sound: a player, started by a press, never by itself. */
export function SoundFilm({ film, title }: Readonly<{ film: ShownPicture; title: string }>) {
  const { player } = useTranslation().t.publicHome;
  return (
    <VideoPlayer
      src={film.sources?.mp4 ?? ""}
      poster={film.src}
      title={title}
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
