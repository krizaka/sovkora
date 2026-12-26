/**
 * @file route.ts
 * @description Catch-all BFF proxy for the SecOps console.
 *
 * Same contract as the web client's: the browser never reaches a backend port
 * directly (AGENTS.md §8). The session JWT is injected server-side and the
 * request is forwarded to the edge, whose route table sends /api/v1/billing/**
 * to the billing service.
 *
 * The console only ever calls /api/v1/**. Billing's hold/settle endpoints live
 * under /internal/v1 and are not in the edge's route table at all, so they are
 * unreachable from here by construction rather than by discipline.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { authOptions } from "@/console/core/auth/auth-options";
import { SESSION_COOKIE } from "@/console/core/auth/session-cookie";
import { backendToken } from "@/core/auth/backend-token";
import { forwardedBody } from "@/console/core/config/bff-body";
import { backendPath, invalidPath, upstreamFailure } from "@/core/server/bff-boundary";

async function proxyRequest(req: NextRequest, segments: string[], method: string) {
  const edgeUrl = process.env.ROUTER_URL || "http://localhost:8088";
  const path = backendPath(segments);
  if (path === null) {
    return invalidPath();
  }

  try {
    // The console's own cookie and key, never the public site's.
    const token = await backendToken(req, { cookieName: SESSION_COOKIE, secret: authOptions.secret });
    if (!token) {
      return NextResponse.json({ error: "Unauthorized: no active admin session" }, { status: 401 });
    }

    const { search } = new URL(req.url);
    const targetUrl = `${edgeUrl}/api/v1/${path}${search}`;

    // A multipart upload (the law corpus' manual import) keeps its bytes and boundary; any other write is JSON.
    const { body, contentType: sentType } = await forwardedBody(req, method);

    const response = await fetch(targetUrl, {
      method,
      headers: {
        "Content-Type": sentType,
        Authorization: `Bearer ${token}`,
      },
      body,
    });

    // 204 / 205 / 304 carry no body — a Response cannot be built with one (the identity service answers 204 to an erasure).
    if ([204, 205, 304].includes(response.status)) return new NextResponse(null, { status: response.status });

    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      return NextResponse.json(await response.json(), { status: response.status });
    }
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "Content-Type": contentType || "text/plain" },
    });
  } catch (error: unknown) {
    return upstreamFailure(`console ${method} /api/v1/${path}`, error);
  }
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, (await params).path, "GET");
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, (await params).path, "POST");
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, (await params).path, "PUT");
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  return proxyRequest(req, (await params).path, "DELETE");
}
