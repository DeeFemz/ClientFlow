import {navigation} from "./navigation";
import {sectionHref} from "./workspace-discovery.cjs";
export const menuGroups=[
  {label:"Work management",icon:"folder",items:["work-overview","clients","projects","tasks","upcoming","calendar"]},
  {label:"Finance",icon:"wallet",items:["finance-overview","invoices","quotations","payments","expenses"]},
  {label:"Business insights",icon:"chart",items:["reports","activity"]},
  {label:"Workspace",icon:"settings",items:["subscription","settings"]},
  {label:"Support",icon:"help",items:["help","documentation","feedback"]},
  {label:"Account",icon:"users",items:["account/profile","account/preferences","account/notifications","account/privacy","terms","privacy"]}
];
export const extraPages:Record<string,{label:string;icon:string;href:string}>={
  activity:{label:"Activity",icon:"clock",href:"/workspace/activity"},
  help:{label:"Help and support",icon:"help",href:"/help"},
  documentation:{label:"Documentation",icon:"file",href:"/help#documentation"},
  feedback:{label:"Feedback",icon:"message",href:"/help#feedback"},
  "account/profile":{label:"My profile",icon:"users",href:"/account/profile"},
  "account/preferences":{label:"Preferences",icon:"settings",href:"/account/preferences"},
  "account/notifications":{label:"Notifications",icon:"bell",href:"/account/notifications"},
  "account/privacy":{label:"Data and privacy",icon:"file",href:"/account/privacy"},
  terms:{label:"Terms and conditions",icon:"file",href:"/terms"},
  privacy:{label:"Privacy policy",icon:"file",href:"/privacy"}
};
export function pageInfo(id:string) {
  if(extraPages[id])return extraPages[id];
  const item=navigation.find(n=>n.slug===id);
  return {label:id==="settings"?"Business settings":item?.label||id,icon:item?.icon||"grid",href:sectionHref(id)};
}
export const createTypes=["clients","projects","tasks","invoices","quotations","expenses"];
export const createLabels:Record<string,string>={clients:"Client",projects:"Project",tasks:"Task",invoices:"Invoice",quotations:"Quotation",expenses:"Expense"};
export function createHref(type:string){return sectionHref(type)+"?create=1";}
export const allPageIds=["dashboard",...menuGroups.flatMap(g=>g.items)];

