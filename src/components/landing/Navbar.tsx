import Link from "next/link";

export function Navbar() {
  return (
    <header className="border-b border-border-subtle bg-page/95">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
        <Link
          href="/"
          className="flex items-baseline gap-2.5 text-ink focus-visible:rounded-sm"
        >
          <span className="font-display text-2xl font-medium tracking-tight">
            AskDocx
          </span>
          <span className="hidden font-mono text-[11px] uppercase tracking-widest text-ink-muted sm:inline">
            Grounded Q&amp;A
          </span>
        </Link>

        <nav aria-label="Primary" className="flex items-center gap-6">
          <a
            href="#how-it-works"
            className="text-sm text-ink-secondary transition-colors hover:text-ink"
          >
            How it works
          </a>
          <Link
            href="/login"
            className="rounded-md border border-border-strong bg-surface px-3.5 py-1.5 text-sm font-medium text-ink shadow-xs transition-colors hover:border-accent hover:text-accent"
          >
            Sign in
          </Link>
        </nav>
      </div>
    </header>
  );
}
