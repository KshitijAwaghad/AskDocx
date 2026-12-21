export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-6 py-16">
      <p className="font-mono text-xs uppercase tracking-widest text-accent">
        AskDocx · Milestone 1
      </p>
      <h1 className="mt-3 font-display text-4xl font-medium tracking-tight text-ink sm:text-5xl">
        Answers grounded in your documents, down to the exact passage.
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-secondary">
        Project foundation, design tokens, and CI pipeline are configured.
        Next up: designing and building the interactive landing page.
      </p>
      <div className="mt-8 flex flex-wrap gap-3">
        <span className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 font-mono text-xs text-ink-secondary shadow-xs">
          Next.js App Router
        </span>
        <span className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 font-mono text-xs text-ink-secondary shadow-xs">
          Supabase + pgvector
        </span>
        <span className="rounded-md border border-border-subtle bg-surface px-3 py-1.5 font-mono text-xs text-ink-secondary shadow-xs">
          Gemini Free Tier
        </span>
      </div>
    </main>
  );
}
