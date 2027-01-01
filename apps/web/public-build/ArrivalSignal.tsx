"use client";

import { signalArrival } from "@krizaka/visits/arrival";
import { useEffect } from "react";

// @fixed: the public address of the site; another host signals nothing
const SITE_HOST = "www.sovkora.com";

/** Signals the arrival once, after the first page is shown; moving inside the site does not mount it again. */
export function ArrivalSignal() {
  useEffect(() => signalArrival(SITE_HOST, new Date()), []);
  return null;
}
