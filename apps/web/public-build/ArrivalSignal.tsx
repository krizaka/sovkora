"use client";

import { useEffect } from "react";
import { signalArrival } from "@/core/visits/arrival";

/** Signals the arrival once, after the first page is shown; moving inside the site does not mount it again. */
export function ArrivalSignal() {
  useEffect(signalArrival, []);
  return null;
}
