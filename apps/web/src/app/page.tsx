import { PublicHome } from "@/features/landing/components/home/PublicHome";

/**
 * `/` — the public home, the one page file of the dev app and of the export of www.sovkora.com (`scripts/public-routes.mjs`). It
 * reads nothing of the request: the proxy serves the dashboard at this address to a signed-in user (`src/proxy.ts`).
 */
export default function HomePage() {
  return <PublicHome />;
}
