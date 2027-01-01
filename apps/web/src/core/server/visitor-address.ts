/**
 * @file visitor-address.ts
 * @description The address of the person a server call is made for. Identity counts tries per address: without it, every visitor
 * would share the web server's own.
 */

interface ReadHeaders {
  get(name: string): string | null;
}

/**
 * DigitalOcean's `do-connecting-ip`, set by its edge, never by the client; locally (not production) the first `x-forwarded-for`
 * hop. Null in production when the edge did not say.
 */
export function clientIp(headers: ReadHeaders, production: boolean): string | null {
  const edge = headers.get("do-connecting-ip")?.trim();
  if (edge) return edge;
  if (production) return null;
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
}

/** The header that names the visitor to the services behind the edge, which adds its own caller after it; empty when unknown. */
export function namingVisitor(headers: ReadHeaders): Record<string, string> {
  const ip = clientIp(headers, process.env.NODE_ENV === "production");
  return ip ? { "X-Forwarded-For": ip } : {};
}
