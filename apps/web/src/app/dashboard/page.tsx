import { DashboardHome } from "@/app/_home/DashboardHome";

/** The signed-in home. The proxy serves it at `/` when the request carries a session; a stale one is sent to /login by the page's own check. */
export default function DashboardPage() {
  return <DashboardHome />;
}
