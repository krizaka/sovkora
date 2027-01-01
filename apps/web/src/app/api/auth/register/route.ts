/**
 * @file route.ts
 * @description Sign-up endpoint of the BFF. Closed server-side while `AUTH_SIGNUP_ENABLED` is off (the default): 403, no
 * backend call (Dev preview: `site.signup-closed`). Open, it relays the body to the edge's `/api/v1/auth/register`.
 */

import { NextResponse } from "next/server";
import { parseFlag } from "@/core/config/auth-flags";
import { relayWithoutSession } from "@/core/server/auth-relay";

export async function POST(req: Request) {
  if (!parseFlag(process.env.AUTH_SIGNUP_ENABLED)) {
    return NextResponse.json({ error: "Sign-up is closed: Sovkora is in development" }, { status: 403 });
  }
  return relayWithoutSession(req, "/api/v1/auth/register");
}
