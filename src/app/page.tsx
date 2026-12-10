import Link from "next/link";
import { ArrowRight, ArrowUpRight, MapPin } from "lucide-react";
import { CityScene } from "@/components/city-scene";
import { Reveal } from "@/components/reveal";

const steps = [
  {
    index: "01",
    label: "Report",
    text: "Put a local issue on the map with a clear description and a place people recognize.",
  },
  {
    index: "02",
    label: "Recognize",
    text: "Civic Memory connects related reports so recurring problems stay visible over time.",
  },
  {
    index: "03",
    label: "Prioritize",
    text: "Community support adds context to the issues neighbors want decision-makers to see.",
  },
];

export default function Home() {
  return (
    <main className="urbix-home">
      <header className="site-header">
        <Link href="/" className="brand-lockup" aria-label="URBIX home">
          <span className="brand-symbol"><span /></span>
          <span>URBIX</span>
        </Link>
        <nav className="site-nav" aria-label="Main navigation">
          <a href="#approach">Approach</a>
          <a href="#platform">Platform</a>
        </nav>
        <div className="header-actions">
          <Link href="/login" className="header-signin">Sign in</Link>
          <Link href="/signup" className="button button-small button-primary">Join URBIX <ArrowUpRight size={15} /></Link>
        </div>
      </header>

      <section className="hero-section" aria-labelledby="home-title">
        <div className="hero-copy">
          <Reveal>
            <p className="eyebrow"><span className="eyebrow-dot" />Better Cities. Built Together.</p>
            <h1 id="home-title">See the city<br /><span>more clearly.</span></h1>
            <p className="hero-description">URBIX turns local reports into shared context—helping communities recognize recurring issues and bring the right problems into view.</p>
            <div className="hero-actions">
              <Link href="/reports/new" className="button button-primary">Report an issue <ArrowRight size={17} /></Link>
              <Link href="#approach" className="text-link">How URBIX works <ArrowUpRight size={15} /></Link>
            </div>
            <p className="hero-note"><span className="note-line" />For residents. Grounded in real reports.</p>
          </Reveal>
        </div>

        <Reveal className="hero-visual-reveal" delay={100}>
          <figure className="hero-visual-frame">
            <div className="visual-topline">
              <span>URBIX / CITY MODEL 001</span>
              <span>BUILDING · ROAD · GREEN SPACE</span>
            </div>
            <CityScene />
            <figcaption className="visual-caption">
              <div className="caption-pin"><MapPin size={15} strokeWidth={1.8} /></div>
              <div><p>A city, in context</p><span>Local places. Shared understanding.</span></div>
              <span className="caption-coordinate">URBIX / 3D STUDY</span>
            </figcaption>
          </figure>
        </Reveal>
      </section>

      <section className="approach-section" id="approach" aria-labelledby="approach-title">
        <Reveal className="approach-intro">
          <p className="eyebrow eyebrow-muted">A better view starts nearby</p>
          <h2 id="approach-title">Small issues can<br /><span>tell a larger story.</span></h2>
        </Reveal>
        <Reveal className="approach-body" delay={100}>
          <p>A broken light, a flooded crossing, a road that keeps failing. On their own, each is easy to miss. Together, reports can show where a neighborhood needs attention—and how concerns connect.</p>
          <Link href="/signup" className="underlined-link">Bring your perspective <ArrowUpRight size={15} /></Link>
        </Reveal>
      </section>

      <section className="capabilities-section" id="platform" aria-labelledby="platform-title">
        <div className="section-heading">
          <Reveal>
            <p className="eyebrow"><span className="eyebrow-dot" />From observation to action</p>
            <h2 id="platform-title">Make local knowledge<br /><span>work together.</span></h2>
          </Reveal>
          <Reveal delay={100}>
            <p className="section-aside">One place to report an issue, find its wider pattern, and see which concerns have community support.</p>
          </Reveal>
        </div>
        <div className="process-list">
          {steps.map((step, index) => (
            <Reveal key={step.index} delay={index * 70}>
              <article className="process-row">
                <span className="process-index">{step.index}</span>
                <h3>{step.label}</h3>
                <p>{step.text}</p>
                <span className="process-mark" aria-hidden="true">↗</span>
              </article>
            </Reveal>
          ))}
        </div>
      </section>

      <section className="closing-section">
        <Reveal className="closing-panel">
          <div>
            <p className="eyebrow"><span className="eyebrow-dot" />Start with what you notice</p>
            <h2>Better cities begin<br /><span>with shared attention.</span></h2>
          </div>
          <Link href="/signup" className="button button-primary">Join your community <ArrowRight size={17} /></Link>
          <span className="closing-index">URBIX / BETTER CITIES, BUILT TOGETHER</span>
        </Reveal>
      </section>

      <footer className="site-footer">
        <Link href="/" className="brand-lockup"><span className="brand-symbol"><span /></span><span>URBIX</span></Link>
        <p>Better Cities. Built Together.</p>
        <div><Link href="/login">Sign in</Link><Link href="/signup">Get started</Link></div>
        <span className="footer-copyright">© 2026 URBIX</span>
      </footer>
    </main>
  );
}
