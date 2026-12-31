"use client";

import type { MouseEvent } from "react";
import { Button } from "@krizaka/ui/button";
import { cn } from "@krizaka/ui/cn";
import { useTranslation } from "@/core/context/LocaleContext";
import { PlayMark } from "@/features/landing/components/home/PlayMark";

/** The press starts the video itself, at once: a browser that refused takes nothing later than the press. */
function play({ currentTarget }: MouseEvent) {
  const video = currentTarget.closest("[data-held]")?.querySelector("video");
  void video?.play().catch(() => undefined);
}

/** The play button over a still whose recording the browser would not start (`useRefusedPlay`). */
export function PlayHeld({ className }: Readonly<{ className: string }>) {
  const { loop } = useTranslation().t.publicHome;
  return (
    <div className={cn("pointer-events-none absolute z-10 flex items-center justify-center", className)}>
      <Button
        size="icon"
        aria-label={loop.play}
        onClick={play}
        className="pointer-events-auto size-16 rounded-full border-transparent bg-scrim-strong text-fg-on-media hover:bg-scrim"
      >
        <PlayMark className="ml-1 h-6 w-5" />
      </Button>
    </div>
  );
}
