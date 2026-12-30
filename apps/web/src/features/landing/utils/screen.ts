"use client";

import { useSyncExternalStore } from "react";

/** From this width a picture is drawn for a desktop: `40rem`, where the carousel's own frame widens. */
const WIDE = "(min-width: 40rem)";
/** From this width a recording is played in 1920 pixels: the one in 1280 looks soft there. */
const LARGE = "(min-width: 1024px)";
const subscribeTo = (media: string) => (notify: () => void) => {
  const query = globalThis.matchMedia(media);
  query.addEventListener("change", notify);
  return () => query.removeEventListener("change", notify);
};
const [subscribeWide, subscribeLarge] = [subscribeTo(WIDE), subscribeTo(LARGE)];
/** Neither wide nor large until the browser says so: a phone never asks for the file of a larger screen. */
const onServer = () => false;
export const useWide = () => useSyncExternalStore(subscribeWide, () => globalThis.matchMedia(WIDE).matches, onServer);
export const useLarge = () =>
  useSyncExternalStore(subscribeLarge, () => globalThis.matchMedia(LARGE).matches, onServer);
