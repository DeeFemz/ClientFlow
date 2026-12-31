import Link from "next/link";
import { Brand, Icon } from "@/components/icons";

const features = [
  { icon: "users", title: "Client relationships", text: "Keep contacts, notes and connected work in one place.", href: "/workspace/clients" },
  { icon: "folder", title: "Project delivery", text: "Track deadlines, priorities and progress across projects.", href: "/workspace/projects" },
  { icon: "receipt", title: "Billing and payments", text: "Prepare invoices and see which balances remain open.", href: "/workspace/invoices" },
];

function WorkspacePreview() {
  return <div className="hero-stage" aria-label="Illustration of a ClientFlow workspace">
    <svg className="stage-architecture" viewBox="0 0 520 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {Array.from({length:14},(_,i)=><ellipse key={i} cx="267" cy="222" rx={42+i*18} ry={65+i*17} transform="rotate(-28 267 222)" fill="none" stroke="currentColor" strokeWidth="1"/>)}
      <path d="M0 410 520 84M0 442 520 116M0 474 520 148" fill="none" stroke="currentColor" strokeWidth="1"/>
    </svg>
    <div className="stage-caption"><span/> WORKSPACE PREVIEW</div>
    <div className="stage-window">
      <div className="stage-window-bar"><span className="stage-dots"><i/><i/><i/></span><span>ClientFlow / Overview</span><Icon name="grid" size={15}/></div>
      <div className="stage-content">
        <div className="stage-title"><div><small>WORKSPACE</small><h2>Business overview</h2></div><span className="stage-avatar">CF</span></div>
        <div className="stage-metrics">
          <div><small>Payments received</small><strong>₦850,000</strong></div>
          <div><small>Active projects</small><strong>12</strong></div>
        </div>
        <div className="stage-chart">
          <div><strong>Payment overview</strong><small>Last 6 months</small></div>
          <svg viewBox="0 0 420 125" preserveAspectRatio="none" aria-hidden="true">
            <defs><linearGradient id="preview-fill" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#d7ad55" stopOpacity=".38"/><stop offset="1" stopColor="#d7ad55" stopOpacity="0"/></linearGradient></defs>
            <path d="M0 18H420M0 49H420M0 80H420M0 111H420" stroke="#e0e6f2" strokeDasharray="3 4"/>
            <path d="M0 100 C30 99 38 73 65 77 S103 89 129 65 S167 73 195 57 S226 35 258 43 S292 56 322 31 S375 29 420 8 V125 H0Z" fill="url(#preview-fill)"/>
            <path d="M0 100 C30 99 38 73 65 77 S103 89 129 65 S167 73 195 57 S226 35 258 43 S292 56 322 31 S375 29 420 8" fill="none" stroke="#d7ad55" strokeWidth="3" strokeLinecap="round"/>
          </svg>
          <div className="stage-months"><span>Jan</span><span>Feb</span><span>Mar</span><span>Apr</span><span>May</span><span>Jun</span></div>
        </div>
      </div>
    </div>
    <div className="stage-float"><span><Icon name="check" size={21}/></span><div><strong>Payment recorded</strong><small>Invoice CF-1042</small></div></div>
  </div>;
}

export default function Home() {
  return <main className="marketing">
    <header className="site-header"><div className="site-nav">
      <Link href="/" aria-label="ClientFlow home"><Brand/></Link>
      <nav className="site-links" aria-label="Main navigation"><a href="#features">Features</a><a href="#how-it-works">How it works</a></nav>
      <div className="nav-actions"><Link className="text-link" href="/login">Log in</Link><Link className="button primary" href="/register">Get started <Icon name="arrow" size={17}/></Link></div>
    </div></header>
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-copy">
          <div className="eyebrow"><span className="eyebrow-dot"/> CLIENTFLOW · BUSINESS WORKSPACE</div>
          <h1>Every client.<br/>Every project.<br/><span>In your control.</span></h1>
          <p>Manage clients, projects and payments in one focused workspace built for growing businesses.</p>
          <div className="hero-actions"><Link className="button primary large" href="/register">Get started free <Icon name="arrow" size={19}/></Link><Link className="button secondary large" href="/dashboard">Explore dashboard</Link></div>
          <div className="hero-note"><Icon name="grid" size={16}/> Clients <span aria-hidden="true">·</span> Projects <span aria-hidden="true">·</span> Finance</div>
        </div>
        <WorkspacePreview/>
      </div>
    </section>
    <section id="features" className="features-section">
      <div className="section-intro"><div className="eyebrow plain">CORE FEATURES</div><h2>Everything connected.</h2><p>Move from the first conversation to the final payment.</p></div>
      <div className="feature-grid">{features.map((feature, index) => <article className="feature-card" key={feature.title}>
        <div className="feature-card-top"><span className="feature-icon"><Icon name={feature.icon} size={24}/></span><span className="feature-number">0{index + 1}</span></div>
        <h3>{feature.title}</h3><p>{feature.text}</p>
        <Link className="feature-link" href={feature.href}>Explore <Icon name="arrow" size={16}/></Link>
      </article>)}</div>
    </section>
    <section className="how-section" id="how-it-works"><div><div className="eyebrow plain">HOW IT WORKS</div><h2>From enquiry to paid invoice.</h2><p>Add a client, create a project and track the payments that follow.</p></div><Link className="button primary" href="/dashboard">View workspace <Icon name="arrow" size={18}/></Link></section>
    <footer className="site-footer shared-footer"><Brand/><span>© {new Date().getFullYear()} ClientFlow</span><nav aria-label="Information"><Link href="/terms">Terms and conditions</Link><Link href="/privacy">Privacy policy</Link><Link href="/help">Help and support</Link></nav></footer>
  </main>;
}
