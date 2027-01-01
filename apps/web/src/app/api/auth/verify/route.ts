/**
 * @file route.ts
 * @description Unauthenticated BFF proxy for email verification. Verification happens before
 * login (no session yet), so — unlike the catch-all `/api/v1` proxy — this route does not require
 * a session. It forwards the `{ token }` body to the Router's `/api/v1/auth/verify` (a permitAll
 * endpoint). Replaces the former GraphQL `verifyEmail` mutation (REST-only consolidation).
 */

import { relayWithoutSession } from "@/core/server/auth-relay";

export function POST(req: Request) {
  return relayWithoutSession(req, "/api/v1/auth/verify");
}
