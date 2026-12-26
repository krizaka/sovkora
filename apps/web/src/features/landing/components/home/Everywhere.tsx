"use client";

import Image from "next/image";
import { cn } from "@krizaka/ui/cn";
import { Section } from "@krizaka/ui/page";
import { DeviceFrame } from "@krizaka/ui/step-showcase";
import { sectionPictures, type ShownPicture } from "@/core/clips/pictures";
import { useTranslation } from "@/core/context/LocaleContext";
import { RuledLines } from "@/features/landing/components/home/RuledLines";

/** The capture's own size: the screen stops under the result. */
const SCREEN = { width: 600, height: 842 };

/** The phone's real capture, standing on its surface and cut at the bottom; its light or dark take follows the theme. */
function PhoneCapture({ capture, alt }: Readonly<{ capture: ShownPicture; alt: string }>) {
  // Above the frame's own drawn island: the capture shows the real one.
  const over = "relative z-10 h-full w-full object-cover object-top";
  const still = { ...SCREEN, unoptimized: true, loading: "lazy" } as const;
  return (
    <div className="flex items-end justify-center overflow-hidden rounded-lg bg-surface-2 px-6 pt-6 sm:px-10 sm:pt-10">
      <DeviceFrame
        kind="phone"
        ratio={SCREEN.width / SCREEN.height}
        className="rounded-b-none border-b-0 pb-0 shadow-none"
      >
        <Image {...still} alt={alt} src={capture.src} className={cn(over, "dark:hidden")} />
        {capture.dark && <Image {...still} alt={alt} src={capture.dark} className={cn(over, "hidden dark:block")} />}
      </DeviceFrame>
    </div>
  );
}

/** One device: what it does, line by line, and the state said plainly. */
function Device({ words }: Readonly<{ words: { title: string; lines: readonly string[]; note: string } }>) {
  return (
    <div>
      <h3 className="m-0 mb-4 font-display text-title-lg text-fg-title">{words.title}</h3>
      <RuledLines lines={words.lines} />
      <p className="m-0 mt-4 text-body-sm text-fg-secondary">{words.note}</p>
    </div>
  );
}

/** The phone app and the Mac app. Without a real capture of the phone the section is not drawn; the Mac has words only. */
export function Everywhere({
  captures = sectionPictures("home", "phone"),
}: Readonly<{ captures?: readonly ShownPicture[] }>) {
  const { t } = useTranslation();
  const { everywhere, alt } = t.publicHome;
  const [capture] = captures;
  if (!capture) {
    return null;
  }
  return (
    <Section id="apps" title={everywhere.title} lead={everywhere.lead}>
      <div className="grid gap-x-8 gap-y-12 md:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
        <article className="flex flex-col gap-6">
          <PhoneCapture capture={capture} alt={alt[capture.id]} />
          <Device words={everywhere.phone} />
        </article>
        <article className="md:self-center">
          <Device words={everywhere.mac} />
        </article>
      </div>
    </Section>
  );
}
