import Link from "next/link";
import { Brand, Icon } from "./icons";
import { AuthForm } from "./auth-form";

export function AuthPreview({mode,notice,nextPath,recovery}:{mode:"login"|"register"|"forgot-password";notice?:string;nextPath?:string;recovery?:boolean}) {
  const title = mode === "login" ? "Log in to ClientFlow" : mode === "register" ? "Create your workspace" : "Reset your password";
  return <main className="auth-page auth-preview-page"><header className="auth-preview-top"><Link href="/" aria-label="ClientFlow home"><Brand/></Link><Link className="auth-home-link" href="/">Back to home <Icon name="arrow" size={15}/></Link></header>
    <div className="auth-preview-layout"><section className="auth-story"><div className="eyebrow plain">YOUR BUSINESS, IN FLOW</div><h2>Make space for<br/><em>good work.</em></h2><p>Bring clients, projects, invoices, and everyday tasks into one calm workspace.</p><div className="auth-story-card"><div className="auth-story-top"><span className="auth-story-mark">✳</span><div><strong>Today at a glance</strong><small>Your work, moving forward</small></div><span className="auth-live-dot"/></div><div className="auth-story-stats"><div><strong>04</strong><small>Projects</small></div><div><strong>12</strong><small>Open tasks</small></div><div><strong>08</strong><small>Invoices</small></div></div><div className="auth-story-line"><span/><span/><span/><span/><span/><span/><span/></div></div><div className="auth-story-foot"><span>CLIENTS</span><span>PROJECTS</span><span>FINANCE</span><span>WORKFLOW</span></div></section>
      <section className="auth-card auth-form-card"><div className="auth-mobile-brand"><Brand/></div><div className="auth-step-label"><span className="auth-step-dot"/> CLIENTFLOW ACCOUNT</div><h1>{title}</h1><p className="auth-form-intro">{mode==="login"?"Welcome back. Pick up where your business left off.":mode==="register"?"Set up your space and bring your business into focus.":"Enter your email and we’ll help you get back into your workspace."}</p>
        <AuthForm mode={mode} notice={notice} nextPath={nextPath} recovery={recovery}/>
        <div className="auth-divider"><span/>or<span/></div><Link className="button secondary auth-demo-link" href="/dashboard">Explore the demo workspace <Icon name="arrow" size={16}/></Link>
        <div className="auth-switch">{mode==="login"?<>New to ClientFlow? <Link href="/register">Create an account</Link></>:mode==="register"?<>Already have an account? <Link href="/login">Log in</Link></>:<>Remembered it? <Link href="/login">Back to log in</Link></>}</div>
        {mode==="login"&&<div className="auth-forgot"><Link href="/forgot-password">Forgot password?</Link></div>}
      </section>
    </div><footer className="auth-preview-footer"><span>© 2026 ClientFlow</span><span>Built for the people behind the business.</span></footer>
  </main>;
}
