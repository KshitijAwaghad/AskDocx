import Link from "next/link";
import { Navbar } from "@/components/landing/Navbar";
import { HeroDemo } from "@/components/landing/HeroDemo";
import { ScrollWalkthrough } from "@/components/landing/ScrollWalkthrough";
import { EvalResultsSection } from "@/components/landing/EvalResultsSection";

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <Navbar />

      <main className="flex-1">
        {/* Hero + Signature Interactive Demo */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 sm:pt-20">
          <div className="max-w-3xl">
            <p className="animate-fade-up font-mono text-xs uppercase tracking-widest text-accent">
              Citation-First Document Q&amp;A
            </p>
            <h1
              style={{ animationDelay: "60ms" }}
              className="animate-fade-up mt-3 font-display text-4xl font-medium tracking-tight text-ink sm:text-5xl"
            >
              Ask your documents. Verify every line.
            </h1>
            <p
              style={{ animationDelay: "120ms" }}
              className="animate-fade-up mt-4 text-base leading-relaxed text-ink-secondary sm:text-lg"
            >
              Upload PDFs or notes, ask a question, and inspect the exact
              passage behind every claim. When the document doesn&apos;t have
              the answer, AskDocx says so instead of guessing.
            </p>
            <div
              style={{ animationDelay: "180ms" }}
              className="animate-fade-up mt-6 flex flex-wrap items-center gap-4"
            >
              <Link
                href="/login"
                className="rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-ink-inverse shadow-xs transition-all hover:-translate-y-0.5 hover:bg-accent-hover"
              >
                Upload a document
              </Link>
              <a
                href="#how-it-works"
                className="text-sm font-medium text-ink-secondary underline decoration-border-strong underline-offset-4 transition-colors hover:text-ink"
              >
                Read the pipeline
              </a>
            </div>
          </div>

          <div style={{ animationDelay: "240ms" }} className="animate-fade-up">
            <HeroDemo />
          </div>
        </section>

        <ScrollWalkthrough />
        <EvalResultsSection />
      </main>

      <footer className="border-t border-border-subtle bg-subtle/40 py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-6 text-xs text-ink-muted sm:flex-row sm:items-center">
          <span className="font-display text-sm font-medium text-ink">
            AskDocx
          </span>
          <p className="font-mono">
            Row-level security · Server-side keys · Untrusted-data isolation
          </p>
        </div>
      </footer>
    </div>
  );
}
