/**
 * @file route.ts
 * @description BFF proxy for a job's media, served under /api/v1/assets/{jobId}/{filename}.
 *
 * A browser `<img src>` / `<video src>` cannot carry an `Authorization` header, so this
 * server-side route attaches the session JWT and streams the bytes back.
 *
 * It takes **no** authorisation decision. The route it replaced built its target from
 * `/uploads/${segments.join("/")}`, where the first segment was the owner — and never compared it
 * to the session, so any signed-in user could read any other's media by editing one segment. The
 * owner is now resolved server-side from the job record; the path here only names a file.
 *
 * A dedicated route rather than the generic `/api/v1/[...path]` one: that proxy buffers non-SSE
 * responses, which would corrupt binary payloads and hold a whole video in memory per viewer.
 * Here the body is piped and `Range` is forwarded so `<video>` seeking keeps working (206).
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { backendToken } from "@/core/auth/backend-token";
import { backendPath, invalidPath, upstreamFailure } from "@/core/server/bff-boundary";

const ROUTER_URL = process.env.ROUTER_URL || process.env.GATEWAY_URL || "http://localhost:8080";

/** Upstream response headers safe to forward verbatim to the browser. */
const FORWARDED_HEADERS = [
  "content-type",
  "content-length",
  "content-range",
  "accept-ranges",
  "last-modified",
  "etag",
  "cache-control",
];

async function proxyAsset(req: NextRequest, segments: string[], method: "GET" | "HEAD") {
  const path = backendPath(segments);
  if (path === null) {
    return invalidPath();
  }
  const sessionToken = await backendToken(req);
  if (!sessionToken) {
    return NextResponse.json({ error: "Unauthorized: Missing active security context" }, { status: 401 });
  }

  const { search } = new URL(req.url);
  const targetUrl = `${ROUTER_URL}/api/v1/assets/${path}${search}`;

  const headers: Record<string, string> = {
    Authorization: `Bearer ${sessionToken}`,
  };
  const range = req.headers.get("range");
  if (range) {
    headers.Range = range;
  }

  try {
    const response = await fetch(targetUrl, { method, headers });

    const responseHeaders = new Headers();
    for (const name of FORWARDED_HEADERS) {
      const value = response.headers.get(name);
      if (value) {
        responseHeaders.set(name, value);
      }
    }
    // The backend sends `no-store`; this is the floor if it ever stops. Authenticated media must
    // not survive in any cache a second viewer could reach.
    if (!responseHeaders.has("cache-control")) {
      responseHeaders.set("Cache-Control", "private, no-store");
    }

    return new NextResponse(method === "HEAD" ? null : response.body, {
      status: response.status,
      headers: responseHeaders,
    });
  } catch (error: unknown) {
    return upstreamFailure(`${method} /api/v1/assets/${path}`, error, 502);
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyAsset(req, path, "GET");
}

export async function HEAD(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const { path } = await params;
  return proxyAsset(req, path, "HEAD");
}
