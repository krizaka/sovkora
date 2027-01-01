/**
 * @file ip-allow.ts
 * @description The network gate of the console, pure: only the client addresses listed in `AUTH_ALLOWED_IPS`
 * (comma-separated) reach it, as `core/server/visitor-address.ts` reads them. In production an empty list lets nobody in.
 */

export function parseAllowList(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function ipAllowed(ip: string | null, allowList: string[], production: boolean): boolean {
  if (allowList.length === 0) return !production;
  return ip !== null && allowList.includes(ip);
}
