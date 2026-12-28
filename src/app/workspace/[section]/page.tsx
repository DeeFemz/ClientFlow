import { notFound } from "next/navigation";
import { LiveWorkspace } from "@/components/live-workspace";
import { navigation } from "@/lib/navigation";
export default async function WorkspacePage({params,searchParams}: {params: Promise<{section:string}>;searchParams:Promise<{record?:string;create?:string;saved?:string}>}) {
  const {section} = await params;
  const item=navigation.find(n=>n.slug===section);
  if (!item) notFound();
  const {record,create,saved}=await searchParams;
  return <LiveWorkspace key={section+":"+(record||"")+":"+(create||"")+":"+(saved||"")} section={section} recordId={record} create={create==="1"} saved={saved==="1"}/>;
}
