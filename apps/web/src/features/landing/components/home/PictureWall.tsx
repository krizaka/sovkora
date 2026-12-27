import { Section } from "@krizaka/ui/page";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { ResultPicture } from "@/features/landing/components/home/ResultPicture";

/** The pictures made with Sovkora, large, two by two; without any there is no section. */
export function PictureWall({ pictures = sectionPictures("home", "wall") }: Readonly<{ pictures?: ShownPicture[] }>) {
  const { wall } = useTranslation().t.publicHome;
  if (pictures.length === 0) {
    return null;
  }
  return (
    <Section id="images" title={wall.title} lead={wall.lead}>
      <ul className="m-0 grid list-none gap-3 p-0 sm:grid-cols-2" data-testid="picture-wall">
        {pictures.map((picture) => (
          <li key={picture.id} className="relative aspect-[4/3] overflow-hidden rounded-lg bg-surface-2">
            <ResultPicture picture={picture} />
          </li>
        ))}
      </ul>
    </Section>
  );
}
