import { LiveWorkspace } from "@/components/live-workspace";
import { requireAuthenticatedPage } from "@/lib/supabase/auth";
export const metadata = {title:"Dashboard · ClientFlow"};
export default async function Dashboard() {
  await requireAuthenticatedPage("/dashboard");
  return <LiveWorkspace key="dashboard" section="dashboard"/>;
}
