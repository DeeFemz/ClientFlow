import Link from "next/link";
import { Brand, Icon } from "./icons";

export function AuthPreview({mode}: {mode: "login" | "register" | "forgot-password"}) {
  const title = mode === "login" ? "Log in to ClientFlow" : mode === "register" ? "Create your workspace" : "Reset your password";
  return <main className="auth-page"><Link href="/"><Brand/></Link><section className="auth-card">
    <div className="eyebrow plain">CLIENTFLOW ACCOUNT</div><h1>{title}</h1>
    <p>Account setup is planned for the next development phase. Explore the demo workspace to preview ClientFlow today.</p>
    <Link className="button primary" href="/dashboard">Explore demo workspace <Icon name="arrow" size={18}/></Link>
    {mode==="register" && <p className="auth-legal">Review the <Link href="/terms">Terms and conditions</Link> and <Link href="/privacy">Privacy policy</Link>. Registration and terms acceptance will be available when account registration is implemented.</p>}
    <div className="auth-links"><Link href="/">Back to home</Link><Link href={mode === "login" ? "/register" : "/login"}>{mode === "login" ? "Create account" : "Log in"}</Link></div>
    {mode === "login" && <div className="auth-links"><Link href="/forgot-password">Forgot password?</Link></div>}
  </section></main>;
}
