import { NextResponse } from "next/server";

/**
 * @file bff-boundary.ts
 * @description What crosses the BFF on its way to the edge and back, shared by every proxy route: the backend path built
 * from the router's catch-all segments, and a failed upstream call answered without its cause. Server-side only.
 */

/**
 * A segment is one plain name: never empty, `.` or `..`, never a separator, a control character or a percent escape.
 * The router decodes a catch-all segment once, so a `%` still there is a double-encoded `..` or `/` that the URL
 * parser of `fetch` (`%2e%2e`) or a downstream decoder would turn into a parent step.
 */
function isPlainSegment(segment: string): boolean {
  if (segment === "" || segment === "." || segment === "..") {
    return false;
  }
  return !/[/\\%\u0000-\u001f]/.test(segment);
}

/**
 * The path after the proxy's base, each segment encoded once, or null when any segment could climb out of that base
 * (`..` resolved by `fetch` would reach another backend route with the session token attached).
 */
export function backendPath(segments: readonly string[]): string | null {
  return segments.every(isPlainSegment) ? segments.map(encodeURIComponent).join("/") : null;
}

/** The answer to a path {@link backendPath} refused. */
export function invalidPath(): NextResponse {
  return NextResponse.json({ error: "Invalid request path" }, { status: 400 });
}

/**
 * A failed upstream call: the cause goes to the server log under an id, the client gets the id only, never an internal
 * message (an address, a port, a stack).
 */
export function upstreamFailure(where: string, error: unknown, status = 500): NextResponse {
  const id = crypto.randomUUID();
  console.error(`[BFF] ${id} ${where} failed:`, error);
  return NextResponse.json({ error: "Upstream request failed", id }, { status });
}
