import Link from "next/link";

const services = [
  { number: "01", title: "Find the drop-off", copy: "We review where people hesitate, abandon a form, or fail to reach your business." },
  { number: "02", title: "Build the better path", copy: "A focused, mobile-first intake experience tailored to one service customers already want." },
  { number: "03", title: "Measure actual inquiries", copy: "Review qualified requests and what happened next. No vague promises or vanity metrics." },
];

export default function Home() {
  return (
    <div className="site-shell">
      <div className="announcement"><span className="status-dot" /> A small studio for businesses ready to turn more interest into real inquiries.</div>
      <header className="site-header">
        <Link href="/" className="wordmark" aria-label="First Dollar home">FIRST<span>DOLLAR</span><i>.</i></Link>
        <nav aria-label="Main navigation"><a href="#approach">Approach</a><a href="#pilot">The pilot</a><Link href="/demo/" className="nav-cta">Explore a demo <span aria-hidden="true">↗</span></Link></nav>
      </header>
      <main>
        <section className="home-hero">
          <div className="hero-copy">
            <div className="section-label"><span className="small-line"/> CUSTOMER ACQUISITION, WITHOUT THE GUESSWORK</div>
            <h1>More visitors<br/>should become <em>customers.</em></h1>
            <p className="hero-description">Your business already gets attention. We design a clearer path from “I’m interested” to “I’d like to book.” Built for local service companies, not marketing dashboards.</p>
            <div className="hero-actions"><Link className="primary-action" href="/demo/">Experience the demo <span aria-hidden="true">↗</span></Link><a className="text-action" href="#pilot">See how the pilot works <span aria-hidden="true">↓</span></a></div>
            <div className="hero-footnote"><span className="status-dot"/> Small, focused pilots. Clear scope. No inflated guarantees.</div>
          </div>
          <div className="hero-visual" aria-label="Conceptual example of how customer requests flow through a service intake">
            <div className="visual-top"><span>THE CUSTOMER JOURNEY</span><span>LIVE EXPERIENCE / DEMO</span></div>
            <div className="journey-heading">From a question to<br/><strong>a clear next step.</strong></div>
            <div className="journey-panel"><div className="panel-number">01 / 03</div><h3>What do you need help with?</h3><div className="journey-choice selected"><span className="choice-circle">✓</span> My heating stopped working <span aria-hidden="true">↗</span></div><div className="journey-choice"><span className="choice-circle"/> I want a second opinion</div><div className="journey-choice"><span className="choice-circle"/> I'm exploring an upgrade</div><div className="journey-progress"><span/></div></div>
            <div className="visual-bottom"><span>BUILT AROUND THE CUSTOMER</span><span>NOT ANOTHER GENERIC FORM</span></div>
          </div>
        </section>
        <section id="approach" className="approach-section">
          <div className="section-intro"><span className="section-label">THE APPROACH</span><h2>One small improvement.<br/><em>A measurable difference.</em></h2></div>
          <div className="service-grid">{services.map(item=><article className="service-card" key={item.number}><span className="service-number">{item.number} /</span><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div>
        </section>
        <section id="pilot" className="pilot-section"><div><span className="section-label light-label">START SMALL. LEARN FAST.</span><h2>A focused pilot.<br/><em>Not a six-month contract.</em></h2><p>We'll start with one service and one customer journey. You see a working concept before deciding whether to move forward.</p></div><div className="pilot-card"><div className="pilot-card-label">PROPOSED STARTING PILOT</div><div className="pilot-price">$500<span> total</span></div><div className="pilot-rule"/><p>One conversion-focused intake experience, a defined scope, and a 14-day review. Results depend on your traffic, offers, and follow-up.</p><a className="pilot-link" href="mailto:bferrell514@gmail.com?subject=First%20Dollar%20pilot%20inquiry">Discuss your project <span aria-hidden="true">↗</span></a></div></section>
      </main>
      <footer className="site-footer"><span className="wordmark">FIRST<span>DOLLAR</span><i>.</i></span><span>Better journeys. More meaningful inquiries.</span><a href="mailto:bferrell514@gmail.com?subject=First%20Dollar%20inquiry">Get in touch ↗</a></footer>
    </div>
  );
}
