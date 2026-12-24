/**
 * @file route.ts
 * @description Catch-all API Route Handler that acts as a server-side BFF (Backend-for-Frontend) proxy
 * for all REST endpoints under /api/v1/*.
 *
 * This handler validates the client session, injects the session JWT the identity service
 * issued at login as the Bearer token, and proxies the request to the Sovkora edge (:8088),
 * whose route table fans /api/v1/* out to the owning service (conversation, identity, …).
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { backendToken } from "@/core/auth/backend-token";

/**
 * A path segment is one plain name: never empty, `.` or `..`, never a separator, a control
 * character or a leftover percent escape (a double-encoded `..` or `/`). The router decodes once,
 * so a segment that still holds `%` after that would be decoded again downstream.
 */
function isSafeSegment(segment: string): boolean {
  if (segment === "" || segment === "." || segment === "..") {
    return false;
  }
  return !/[/\\%\u0000-\u001f]/.test(segment);
}

function badRequest() {
  return NextResponse.json({ error: "Invalid request path" }, { status: 400 });
}

async function proxyRequest(req: NextRequest, segments: string[], method: string) {
  const edgeUrl = process.env.ROUTER_URL || process.env.GATEWAY_URL || "http://localhost:8088";

  try {
    const token = await backendToken(req);
    if (!token) {
      return NextResponse.json({ error: "Unauthorized: Missing active security context" }, { status: 401 });
    }

    if (!segments.every(isSafeSegment)) {
      return badRequest();
    }
    const pathStr = segments.map(encodeURIComponent).join("/");
    const { search } = new URL(req.url);
    const targetUrl = `${edgeUrl}/api/v1/${pathStr}${search}`;

    let body: BodyInit | undefined = undefined;
    if (["POST", "PUT", "PATCH"].includes(method)) {
      try {
        const reqContentType = req.headers.get("content-type") || "";
        if (reqContentType.includes("multipart/form-data")) {
          body = await req.arrayBuffer();
        } else {
          body = await req.text();
        }
      } catch {
        // Request has no body or reading failed
      }
    }

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };

    // Forward incoming content type if present
    const reqContentType = req.headers.get("content-type");
    if (reqContentType) {
      headers["Content-Type"] = reqContentType;
    }

    const response = await fetch(targetUrl, {
      method,
      headers,
      body,
    });

    const contentType = response.headers.get("content-type") || "";

    // 204/205/304 carry no body, and a Response refuses one: relaying "" with these statuses threw
    // "Invalid response status code 204" and turned every approve / uninstall into a 500.
    if ([204, 205, 304].includes(response.status)) {
      return new NextResponse(null, { status: response.status });
    }

    // Server-Sent Events (e.g. /api/v1/jobs/stream): pipe the body straight
    // through. Buffering a long-lived stream with .text() never resolves, so the
    // browser EventSource (useJobSSE) would never receive job-status/-progress
    // events and tasks stay stuck "in progress". Mirrors the dedicated chat
    // streaming route.
    if (contentType.includes("text/event-stream")) {
      return new NextResponse(response.body, {
        status: response.status,
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
          "X-Accel-Buffering": "no",
        },
      });
    }

    if (contentType.includes("application/json")) {
      const data = await response.json();
      return NextResponse.json(data, { status: response.status });
    } else {
      const data = await response.text();
      return new NextResponse(data, {
        status: response.status,
        headers: { "Content-Type": contentType },
      });
    }
  } catch (error: unknown) {
    // The cause stays in the server log under an id; the client gets the id, never the message.
    const id = crypto.randomUUID();
    console.error(`[BFF Proxy] ${id} error proxying ${method} to /api/v1/:`, error);
    return NextResponse.json({ error: "Upstream request failed", id }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const resolvedParams = await params;
  return proxyRequest(req, resolvedParams.path, "POST");
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const resolvedParams = await params;
  return proxyRequest(req, resolvedParams.path, "GET");
}

export async function PUT(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const resolvedParams = await params;
  return proxyRequest(req, resolvedParams.path, "PUT");
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const resolvedParams = await params;
  return proxyRequest(req, resolvedParams.path, "DELETE");
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const resolvedParams = await params;
  return proxyRequest(req, resolvedParams.path, "PATCH");
}
