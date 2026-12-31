import { AuthPreview } from "@/components/auth-preview";
import { redirectAuthenticatedUser } from "@/lib/supabase/auth";
export default async function Page({searchParams}:{searchParams:Promise<{recovery?:string;error?:string}>}) {
  const {recovery,error}=await searchParams;
  if(recovery!=="1") await redirectAuthenticatedUser();
  return <AuthPreview mode="forgot-password" notice={error} recovery={recovery==="1"}/>;
}
