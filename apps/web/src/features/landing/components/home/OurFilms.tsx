"use client";

import { MediaPlayer } from "@krizaka/ui/media-player";
import { Section } from "@krizaka/ui/page";
import { sectionPictures, type ShownFilm, type ShownPicture } from "@/core/clips/pictures";
import { fill } from "@/core/context/fill";
import { useTranslation } from "@/core/context/LocaleContext";
import { playerLabels } from "@/features/landing/components/home/player-labels";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";
import { useWide } from "@/features/landing/utils/screen";

const SHAPE = { upright: "9 / 16", lying: "1920 / 804" } as const;

/** One film: its poster, its name and its length. A press opens it whole with its sound; nothing of it is asked for before. */
function FilmCard({ id, name, film }: Readonly<{ id: ShownPicture["id"]; name: string; film: ShownFilm }>) {
  const { t, locale } = useTranslation();
  const { alt, film: words, films, player } = t.publicHome;
  const isWide = useWide();
  const isLying = isWide && !film.single;
  return (
    <li className="public-home-film-card" data-shape={isLying ? "lying" : "upright"}>
      <MediaPlayer
        {...film.takes[locale][isLying ? "wide" : "phone"]}
        mode="lightbox"
        vertical={!isLying}
        ratio={isLying ? SHAPE.lying : SHAPE.upright}
        title={name}
        posterAlt={alt[id]}
        playLabel={fill(films.play, { name })}
        labels={playerLabels(player)}
        closeLabel={words.close}
      />
      <p className="m-0 mt-3 flex items-baseline justify-between gap-2 text-body-lg text-fg">
        {name}
        <span className="shrink-0 whitespace-nowrap text-body-sm text-fg-secondary">
          {fill(films.length, { seconds: film.seconds })}
        </span>
      </p>
    </li>
  );
}

const isNamed = <T extends string>(names: Record<T, string>, id: string): id is T => id in names;

/** Our films, in one row: swiped on a phone, side by side at one height on a desktop. They are ours, never said to be made in Sovkora. */
export function OurFilms({ pictures = sectionPictures("home", "film") }: Readonly<{ pictures?: ShownPicture[] }>) {
  const { films } = useTranslation().t.publicHome;
  if (pictures.length === 0) {
    return null;
  }
  return (
    <Section id="films" reveal="section" title={films.title} lead={films.credit}>
      <ul className="public-home-row">
        {pictures.map(
          ({ id, film }) =>
            film && isNamed(films.names, id) && <FilmCard key={id} id={id} name={films.names[id]} film={film} />,
        )}
      </ul>
    </Section>
  );
}

/** What our films use: silent excerpts, each named by what it shows. */
export function Techniques({
  pictures = sectionPictures("home", "technique"),
}: Readonly<{ pictures?: ShownPicture[] }>) {
  const { techniques, credit } = useTranslation().t.publicHome;
  const isWide = useWide();
  if (pictures.length === 0) {
    return null;
  }
  return (
    <Section id="techniques" reveal="section" title={techniques.title} lead={`${credit["our-film"]}.`}>
      {/* On a phone the row scrolls and holds nothing to press: the keyboard stops on the row itself. */}
      <ul className="public-home-row" aria-label={techniques.title} tabIndex={isWide ? undefined : 0}>
        {pictures.map(
          (picture) =>
            isNamed(techniques.names, picture.id) && (
              <li key={picture.id} className="public-home-technique">
                <div className="relative aspect-[4/5] overflow-hidden rounded-xl bg-media">
                  <ResultPicture picture={{ ...picture, ...picture.phone }} />
                </div>
                <p className="m-0 mt-3 text-body-lg text-fg">{techniques.names[picture.id]}</p>
              </li>
            ),
        )}
      </ul>
    </Section>
  );
}
