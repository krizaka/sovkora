"use client";

import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { Section } from "@krizaka/ui/page";
import { useWide } from "@/features/landing/utils/screen";

const subscribeAddress = (notify: () => void) => {
  globalThis.addEventListener("hashchange", notify);
  return () => globalThis.removeEventListener("hashchange", notify);
};
const notOnServer = () => false;

/** Whether the section is open: by its own press, or because a link of the page or the address names it. */
function useFold(id: string) {
  const [pressed, setPressed] = useState<boolean | null>(null);
  const isNamed = useSyncExternalStore(subscribeAddress, () => globalThis.location.hash === `#${id}`, notOnServer);
  useEffect(() => {
    // The address does not change when it names the section already: the press on the link says it.
    const follow = ({ target }: MouseEvent) => {
      if (target instanceof Element && target.closest(`a[href$="#${id}"]`)) {
        setPressed(true);
      }
    };
    document.addEventListener("click", follow);
    return () => document.removeEventListener("click", follow);
  }, [id]);
  return [pressed ?? isNamed, setPressed] as const;
}

/**
 * A section of text, folded on a phone under its title: the reader opens the one they want. Its text is in the page either way, and a
 * keyboard opens it (a native `<details>`). From `40rem` it is a plain section; the stylesheet shows it whole there before the script runs.
 */
export function FoldedSection({
  id,
  title,
  lead,
  children,
}: Readonly<{ id: string; title: string; lead?: string; children: ReactNode }>) {
  const isWide = useWide();
  const [isOpen, setOpen] = useFold(id);
  if (isWide) {
    return (
      <Section id={id} reveal="section" title={title} lead={lead}>
        {children}
      </Section>
    );
  }
  return (
    <Section aria-labelledby={id} reveal="section" className="public-home-fold">
      <details data-rise open={isOpen} onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary>
          <h2 id={id} className="kz-heading-title">
            {title}
          </h2>
        </summary>
        <div className="public-home-fold-text">
          {lead && <p className="kz-heading-lead m-0 mb-8">{lead}</p>}
          {children}
        </div>
      </details>
    </Section>
  );
}
