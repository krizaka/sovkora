import { relayWithoutSession } from "@/core/server/auth-relay";

/** Sends the reset link: the person has no session, that is why they ask. */
export function POST(req: Request) {
  return relayWithoutSession(req, "/api/v1/auth/forgot");
}
