import {notFound} from "next/navigation";
import {AccountArea} from "@/components/account-area";
import {requireAuthenticatedPage} from "@/lib/supabase/auth";
export default async function Page({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!["profile","preferences","notifications","privacy"].includes(section))notFound();
  await requireAuthenticatedPage(`/account/${section}`);
  return <AccountArea key={section} section={section}/>;
}
