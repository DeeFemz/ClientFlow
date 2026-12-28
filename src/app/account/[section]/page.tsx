import {notFound} from "next/navigation";
import {AccountArea} from "@/components/account-area";
export default async function Page({params}:{params:Promise<{section:string}>}){
  const {section}=await params;
  if(!["profile","preferences","notifications","privacy"].includes(section))notFound();
  return <AccountArea key={section} section={section}/>;
}

