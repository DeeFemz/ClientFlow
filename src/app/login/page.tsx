import { AuthPreview } from "@/components/auth-preview";
import { redirectAuthenticatedUser } from "@/lib/supabase/auth";
import { safeRedirectPath } from "@/lib/auth-validation";
export default async function Page({searchParams}:{searchParams:Promise<{next?:string;error?:string;passwordUpdated?:string;confirmed?:string;loggedOut?:string}>}) {
  const {next,error,passwordUpdated,confirmed,loggedOut}=await searchParams;
  const nextPath=safeRedirectPath(next);
  await redirectAuthenticatedUser(nextPath);
  const notice=error||(passwordUpdated?"password_updated":confirmed?"confirmed":loggedOut?"logged_out":undefined);
  return <AuthPreview mode="login" notice={notice} nextPath={nextPath}/>;
}
