import Link from "next/link";
import {
  ArrowRight,
  BookMarked,
  BrainCircuit,
  MapPinned,
  Vote,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const features = [
  {
    title: "AI Analysis",
    description:
      "Automatically categorize reports, surface urgency, and route issues to the right teams with intelligent triage.",
    icon: BrainCircuit,
  },
  {
    title: "Civic Memory",
    description:
      "Build a living record of neighborhood concerns so patterns, follow-ups, and outcomes are never lost.",
    icon: BookMarked,
  },
  {
    title: "Community Voting",
    description:
      "Let residents signal what matters most, helping leaders prioritize action with transparent public input.",
    icon: Vote,
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-[#0b1220] text-[#f5f3ea]">
      <div className="absolute inset-x-0 top-0 -z-0 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(200,255,61,0.16),_transparent_55%)]" />

      <header className="relative mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#c8ff3d] text-[#0b1220]">
            <MapPinned className="h-5 w-5" />
          </span>
          <span className="text-lg font-semibold tracking-tight">
            CivicPulse AI
          </span>
        </Link>
        <nav className="hidden items-center gap-6 text-sm text-[#f5f3ea]/72 sm:flex">
          <Link href="/dashboard" className="transition-colors hover:text-[#f5f3ea]">
            Dashboard
          </Link>
          <Link href="/login" className="transition-colors hover:text-[#f5f3ea]">
            Sign in
          </Link>
        </nav>
      </header>

      <main className="relative">
        <section className="mx-auto grid w-full max-w-6xl gap-12 px-6 pb-16 pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:pb-24 lg:pt-20">
          <div>
            <p className="inline-flex items-center rounded-full border border-[#c8ff3d]/30 bg-[#c8ff3d]/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-[#c8ff3d]">
              AI-powered civic reporting
            </p>
            <h1 className="mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
              A city that{" "}
              <span className="text-[#c8ff3d]">remembers.</span>
            </h1>
            <p className="mt-6 max-w-2xl text-base leading-7 text-[#f5f3ea]/72 sm:text-lg">
              CivicPulse AI helps communities report issues, understand what needs
              attention, and track progress in one trusted place. Turn everyday
              observations into actionable civic insight.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/signup"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-11 rounded-xl bg-[#c8ff3d] px-6 text-[#0b1220] hover:bg-[#d6ff66]"
                )}
              >
                Report an Issue
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-11 rounded-xl border-white/15 bg-transparent px-6 text-[#f5f3ea] hover:bg-white/5 hover:text-[#f5f3ea]"
                )}
              >
                Explore Dashboard
              </Link>
            </div>
            <div className="mt-10 flex flex-wrap gap-6 text-sm text-[#f5f3ea]/55">
              <div>
                <p className="text-2xl font-semibold text-[#f5f3ea]">Real-time</p>
                <p className="mt-1">Issue visibility</p>
              </div>
              <div className="h-12 w-px bg-white/10 hidden sm:block" />
              <div>
                <p className="text-2xl font-semibold text-[#f5f3ea]">AI-guided</p>
                <p className="mt-1">Report triage</p>
              </div>
              <div className="h-12 w-px bg-white/10 hidden sm:block" />
              <div>
                <p className="text-2xl font-semibold text-[#f5f3ea]">Community</p>
                <p className="mt-1">Driven priorities</p>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-white/10 bg-[#111a2e]/90 p-6 shadow-2xl shadow-black/20">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <p className="text-sm font-medium text-[#f5f3ea]">Live civic signal</p>
                <p className="text-xs text-[#f5f3ea]/50">What your city is reporting</p>
              </div>
              <span className="rounded-full bg-[#c8ff3d]/15 px-2.5 py-1 text-xs font-medium text-[#c8ff3d]">
                Active
              </span>
            </div>
            <div className="mt-5 space-y-4">
              {[
                {
                  title: "Streetlight outage near Main St",
                  meta: "Infrastructure · High priority",
                  status: "Open",
                },
                {
                  title: "Pothole reported on 5th Avenue",
                  meta: "Roads · Medium priority",
                  status: "In review",
                },
                {
                  title: "Park cleanup request resolved",
                  meta: "Public spaces · Low priority",
                  status: "Resolved",
                },
              ].map((item) => (
                <div
                  key={item.title}
                  className="rounded-2xl border border-white/8 bg-white/[0.03] p-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-medium text-[#f5f3ea]">{item.title}</p>
                      <p className="mt-1 text-xs text-[#f5f3ea]/50">{item.meta}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium ${
                        item.status === "Resolved"
                          ? "bg-[#c8ff3d]/15 text-[#c8ff3d]"
                          : "bg-amber-400/10 text-amber-300"
                      }`}
                    >
                      {item.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
            <div className="mt-5 rounded-2xl border border-[#c8ff3d]/20 bg-[#c8ff3d]/[0.06] p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#c8ff3d]">
                Civic Memory
              </p>
              <p className="mt-2 text-sm text-[#f5f3ea]/72">
                Every report adds context, helping your community spot recurring
                issues and measure real progress.
              </p>
            </div>
          </div>
        </section>

        <section className="mx-auto w-full max-w-6xl px-6 pb-20">
          <div className="mb-10 max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#c8ff3d]">
              Built for action
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">
              Everything a responsive city needs.
            </h2>
            <p className="mt-4 text-base leading-7 text-[#f5f3ea]/68">
              From the first report to the final fix, CivicPulse AI keeps people,
              context, and decisions connected.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div
                  key={feature.title}
                  className="rounded-2xl border border-white/10 bg-[#111a2e] p-6 transition-colors hover:border-[#c8ff3d]/25"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#c8ff3d]/12 text-[#c8ff3d]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-5 text-xl font-semibold">{feature.title}</h3>
                  <p className="mt-3 text-sm leading-6 text-[#f5f3ea]/68">
                    {feature.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-6 py-6 text-sm text-[#f5f3ea]/50 sm:flex-row sm:items-center sm:justify-between">
          <p>© 2026 CivicPulse AI. A city that remembers.</p>
          <div className="flex gap-5">
            <Link href="/login" className="hover:text-[#f5f3ea]">
              Sign in
            </Link>
            <Link href="/signup" className="hover:text-[#f5f3ea]">
              Get started
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
