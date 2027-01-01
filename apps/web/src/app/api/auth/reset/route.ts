import { relayWithoutSession } from "@/core/server/auth-relay";

/** Sets the new password: the token of the e-mail is the proof, there is no session. */
export function POST(req: Request) {
  return relayWithoutSession(req, "/api/v1/auth/reset");
}
