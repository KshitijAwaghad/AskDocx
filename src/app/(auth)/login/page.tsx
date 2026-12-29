import Link from "next/link";
import { Suspense } from "react";
import { LoginForm } from "@/components/auth/LoginForm";
import {
  isSupabaseConfigured,
  sanitizeRedirectPath,
} from "@/lib/supabase/config";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

async function LoginCardBody({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = sanitizeRedirectPath(params.next, "/dashboard");
  const configured = isSupabaseConfigured();

  return (
    <LoginForm
      configured={configured}
      nextPath={nextPath}
      initialError={params.error ?? null}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <div className="flex min-h-screen flex-col bg-page text-ink">
      <header className="border-b border-border-subtle">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <Link href="/" className="font-display text-2xl font-medium text-ink">
            AskDocx
          </Link>
          <Link
            href="/"
            className="text-sm text-ink-secondary transition-colors hover:text-ink"
          >
            Back to demo
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-16">
        <div className="w-full max-w-md rounded-lg border border-border-subtle bg-surface p-6 shadow-sm sm:p-8">
          <p className="font-mono text-xs uppercase tracking-widest text-accent">
            Private Workspace
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium tracking-tight text-ink">
            Sign in to your documents
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            Every uploaded document and conversation is isolated to your account
            via Postgres Row-Level Security.
          </p>

          <div className="mt-6">
            <Suspense
              fallback={
                <div className="h-48 animate-pulse rounded-md bg-subtle/60" />
              }
            >
              <LoginCardBody searchParams={searchParams} />
            </Suspense>
          </div>
        </div>
      </main>
    </div>
  );
}
