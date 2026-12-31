import { AuthPreview } from "@/components/auth-preview";
import { redirectAuthenticatedUser } from "@/lib/supabase/auth";
export default async function Page() {
  await redirectAuthenticatedUser();
  return <AuthPreview mode="register"/>;
}
