import Link from "next/link";
import { ArrowUpRight, MapPinned } from "lucide-react";
import type { ReactNode } from "react";

export function AuthFrame({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <main className="auth-page page-transition">
      <div className="auth-layout">
        <aside className="auth-story">
          <Link href="/" className="brand-lockup">
            <span className="brand-symbol"><span /></span><span>URBIX</span>
          </Link>
          <div className="auth-story-copy">
            <p className="eyebrow"><span className="eyebrow-dot" />Better Cities. Built Together.</p>
            <h1>Local reports.<br /><span>A wider picture.</span></h1>
            <p>URBIX helps neighbors record what needs attention, connect repeat problems, and build a shared view of their city.</p>
          </div>
          <div className="auth-story-footer"><span>URBIX / COMMUNITY PLATFORM</span><MapPinned size={17} /></div>
        </aside>
        <section className="auth-main">
          <Link href="/" className="auth-home-link">Back to URBIX <ArrowUpRight size={14} /></Link>
          <div className="auth-card">
            <div className="auth-card-heading">
              <p className="eyebrow eyebrow-muted">{eyebrow}</p>
              <h2>{title}</h2>
              <p>{description}</p>
            </div>
            {children}
          </div>
          <p className="auth-tagline">Better Cities. Built Together.</p>
        </section>
      </div>
    </main>
  );
}
