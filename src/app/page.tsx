import Link from "next/link";
import { Brand, Icon } from "@/components/icons";
import { RevenueChart } from "@/components/chart";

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
          <div className="eyebrow"><Icon name="spark" size={15}/> YOUR BUSINESS WORKSPACE</div>
          <h1>Every client. Every project. <span>One flow.</span></h1>
          <p>Bring your clients, projects and payments together. ClientFlow helps creative businesses stay organised from the first enquiry to the final invoice.</p>
          <div className="hero-actions"><Link className="button primary large" href="/register">Get started free <Icon name="arrow" size={19}/></Link><Link className="button secondary large" href="/dashboard">Explore dashboard</Link></div>
          <div className="hero-note"><span className="note-dot"/> Built for freelancers and creative teams</div>
        </div>
        <div className="preview-wrap" aria-label="ClientFlow dashboard preview">
          <div className="preview-window">
            <div className="preview-top"><span className="window-dots"><i/><i/><i/></span><span>Workspace overview</span><Icon name="grid" size={15}/></div>
            <div className="preview-body">
              <div className="preview-heading"><div><small>WORKSPACE</small><h2>Business overview</h2></div><span className="mini-avatar">AM</span></div>
              <div className="preview-stats"><div><span className="mini-icon"><Icon name="wallet" size={17}/></span><small>Revenue</small><strong>₦850,000</strong></div><div><span className="mini-icon mint"><Icon name="users" size={17}/></span><small>Clients</small><strong>48</strong></div><div><span className="mini-icon peach"><Icon name="folder" size={17}/></span><small>Projects</small><strong>12</strong></div></div>
              <div className="preview-chart"><div className="section-heading"><strong>Revenue overview</strong><span className="tiny-pill">6 months</span></div><RevenueChart compact/></div>
            </div>
          </div>
          <div className="floating-card"><span className="float-icon"><Icon name="check" size={21}/></span><div><strong>Payment recorded</strong><small>Invoice #CF-1042 · ₦75,000</small></div></div>
        </div>
      </div>
    </section>
    <section id="features" className="features-section">
      <div className="section-intro"><div className="eyebrow plain">THE CLIENTFLOW WORKSPACE</div><h2>Less admin. More room to create.</h2><p>Keep the moving parts of your client work connected.</p></div>
      <div className="feature-grid">
        {[
          ["users","Client management","Keep client details and project history in one easy-to-find place."],
          ["folder","Project tracking","Organise deadlines and tasks from booking through delivery."],
          ["receipt","Invoices & payments","Create a clear picture of what has been billed and what remains due."]
        ].map(([icon,title,description]) => <article className="feature-card" key={title}><span className="feature-icon"><Icon name={icon} size={24}/></span><h3>{title}</h3><p>{description}</p></article>)}
      </div>
    </section>
    <section className="how-section" id="how-it-works"><div><div className="eyebrow plain">HOW IT WORKS</div><h2>From enquiry to paid invoice.</h2><p>Add a client, create a project and track the payments that follow.</p></div><Link className="button primary" href="/dashboard">View demo workspace <Icon name="arrow" size={18}/></Link></section>
    <footer className="site-footer shared-footer"><Brand/><span>© {new Date().getFullYear()} ClientFlow · v0.1.0</span><nav aria-label="Information"><Link href="/terms">Terms and conditions</Link><Link href="/privacy">Privacy policy</Link><Link href="/help">Help and support</Link></nav></footer>
  </main>;
}
