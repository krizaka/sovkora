"use client";

import * as React from "react";
import { useStillMotion } from "@/core/clips/usePlayback";

/**
 * Whether the browser refuses to start a muted video by itself, as an iPhone does in Low Power Mode. It is asked of a video without a
 * file: the refusal comes before any file is read, and a browser that would play leaves the question open.
 */
async function refusesPlay(): Promise<boolean> {
  const probe = document.createElement("video");
  probe.muted = true;
  probe.setAttribute("playsinline", "");
  try {
    await probe.play();
    return false;
  } catch (reason) {
    return reason instanceof Error && reason.name === "NotAllowedError";
  }
}

// One answer for the page: it is the browser's, not a video's. Asked again by each frame that starts to listen.
let isRefused = false;
const listeners = new Set<() => void>();
const listen = (notify: () => void) => {
  listeners.add(notify);
  void refusesPlay().then((refused) => {
    isRefused = refused;
    listeners.forEach((tell) => tell());
  });
  return () => {
    listeners.delete(notify);
  };
};
const readRefused = () => isRefused;
const notOnServer = () => false;

/**
 * A recording the browser would not start: `isHeld` until this one plays, and what its frame must carry (`data-held` is where the play
 * button looks for its video). Never under reduced motion or Save-Data: nothing is meant to play there.
 */
export function useRefusedPlay(clip: string | undefined) {
  const isStill = useStillMotion();
  const refused = React.useSyncExternalStore(listen, readRefused, notOnServer);
  const [hasPlayed, setPlayed] = React.useState(false);
  const [shown, setShown] = React.useState(clip);
  if (shown !== clip) {
    setShown(clip);
    setPlayed(false);
  }
  const isHeld = clip !== undefined && refused && !isStill && !hasPlayed;
  return { isHeld, frame: { "data-held": isHeld ? "" : undefined, onPlayCapture: () => setPlayed(true) } };
}
