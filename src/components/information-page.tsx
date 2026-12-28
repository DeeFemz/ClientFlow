import Link from "next/link";
import {Brand} from "./icons";
import {SiteFooter} from "./account-area";
type Section=[string,string];
export function InformationPage({title,sections,draft=false,children}:{title:string;sections:Section[];draft?:boolean;children?:React.ReactNode}){
  return <div className="account-page"><header className="account-header"><Link href="/"><Brand/></Link><Link className="small-link" href="/dashboard">Workspace</Link></header>
    <main className="information-page"><div className="eyebrow plain">CLIENTFLOW</div><h1>{title}</h1>
    {draft&&<p className="draft-notice">Draft for legal review before public launch. Version 0.1. Details in brackets require confirmation.</p>}
    {sections.map(([heading,body])=><section key={heading} id={heading.toLowerCase().replace(/[^a-z0-9]+/g,"-")}><h2>{heading}</h2><p>{body}</p></section>)}
    {children}</main><SiteFooter/></div>;
}

