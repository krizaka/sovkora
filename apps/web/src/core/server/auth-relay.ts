import { NextResponse } from "next/server";
import { upstreamFailure } from "@/core/server/bff-boundary";
import { namingVisitor } from "@/core/server/visitor-address";

/**
 * @file auth-relay.ts
 * @description The identity calls a person makes before having a session (sign-up, e-mail verification, a forgotten password): the body goes to the edge as it is, with the visitor's address,
 * and its status and answer come back. The `/api/v1` catch-all cannot serve them, it refuses a request without a session.
 */
export async function relayWithoutSession(req: Request, path: `/api/v1/auth/${string}`): Promise<NextResponse> {
  const edgeUrl = process.env.ROUTER_URL || process.env.GATEWAY_URL || "http://localhost:8088";
  try {
    const response = await fetch(`${edgeUrl}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...namingVisitor(req.headers) },
      body: await req.text(),
    });
    const text = await response.text();
    return new NextResponse(text || null, {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") || "application/json" },
    });
  } catch (error: unknown) {
    return upstreamFailure(`POST ${path}`, error, 502);
  }
}
