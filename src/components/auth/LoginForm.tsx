"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

interface LoginFormProps {
  configured: boolean;
  nextPath: string;
  initialError?: string | null;
}

export function LoginForm({
  configured,
  nextPath,
  initialError = null,
}: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthLoading, setOauthLoading] = useState<"google" | "github" | null>(
    null
  );
  const [error, setError] = useState<string | null>(initialError);
  const [message, setMessage] = useState<string | null>(null);

  if (!configured) {
    return (
      <div
        role="status"
        className="rounded-lg border border-border-strong bg-subtle/60 p-5 text-sm text-ink-secondary"
      >
        <p className="font-medium text-ink">Supabase is not configured yet.</p>
        <p className="mt-2 leading-relaxed">
          Create a free project on Supabase, copy{" "}
          <code className="font-mono text-xs text-ink">.env.example</code> to{" "}
          <code className="font-mono text-xs text-ink">.env.local</code>, and fill
          in <code className="font-mono text-xs text-ink">NEXT_PUBLIC_SUPABASE_URL</code>{" "}
          and{" "}
          <code className="font-mono text-xs text-ink">
            NEXT_PUBLIC_SUPABASE_ANON_KEY
          </code>
          .
        </p>
      </div>
    );
  }

  async function handleOAuth(provider: "google" | "github") {
    setError(null);
    setMessage(null);
    setOauthLoading(provider);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
            nextPath
          )}`,
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setOauthLoading(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "OAuth sign-in failed.");
      setOauthLoading(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();

      if (mode === "signin") {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        router.push(nextPath);
        router.refresh();
      } else {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(
              nextPath
            )}`,
          },
        });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data.session) {
          router.push(nextPath);
          router.refresh();
        } else {
          setMessage(
            "Account created. Check your inbox for the confirmation link before signing in."
          );
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication request failed."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          disabled={loading || oauthLoading !== null}
          onClick={() => handleOAuth("google")}
          className="flex items-center justify-center gap-2 rounded-md border border-border-strong bg-page px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {oauthLoading === "google" ? "Connecting..." : "Continue with Google"}
        </button>
        <button
          type="button"
          disabled={loading || oauthLoading !== null}
          onClick={() => handleOAuth("github")}
          className="flex items-center justify-center gap-2 rounded-md border border-border-strong bg-page px-3 py-2 text-xs font-medium text-ink transition-colors hover:border-accent hover:text-accent disabled:opacity-60"
        >
          {oauthLoading === "github" ? "Connecting..." : "Continue with GitHub"}
        </button>
      </div>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border-subtle" />
        <span className="mx-3 shrink font-mono text-[10px] uppercase tracking-wider text-ink-muted">
          or use email
        </span>
        <div className="flex-grow border-t border-border-subtle" />
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
      <div
        role="tablist"
        aria-label="Authentication mode"
        className="grid grid-cols-2 rounded-md border border-border-subtle bg-subtle/50 p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signin"}
          onClick={() => {
            setMode("signin");
            setError(null);
            setMessage(null);
          }}
          className={`rounded-sm py-1.5 text-sm font-medium transition-colors ${
            mode === "signin"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-secondary hover:text-ink"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === "signup"}
          onClick={() => {
            setMode("signup");
            setError(null);
            setMessage(null);
          }}
          className={`rounded-sm py-1.5 text-sm font-medium transition-colors ${
            mode === "signup"
              ? "bg-surface text-ink shadow-xs"
              : "text-ink-secondary hover:text-ink"
          }`}
        >
          Create account
        </button>
      </div>

      <div>
        <label
          htmlFor="auth-email"
          className="block text-sm font-medium text-ink"
        >
          Email address
        </label>
        <input
          id="auth-email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
          className="mt-1.5 w-full rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
        />
      </div>

      <div>
        <label
          htmlFor="auth-password"
          className="block text-sm font-medium text-ink"
        >
          Password
        </label>
        <input
          id="auth-password"
          name="password"
          type="password"
          autoComplete={mode === "signin" ? "current-password" : "new-password"}
          required
          minLength={6}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Minimum 6 characters"
          className="mt-1.5 w-full rounded-md border border-border-strong bg-page px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus:border-accent"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-md border border-[var(--status-danger)]/40 bg-[var(--status-danger-soft)] px-3 py-2 text-sm text-[var(--status-danger)]"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded-md border border-accent/40 bg-accent-soft px-3 py-2 text-sm text-ink"
        >
          {message}
        </div>
      )}

      <button
        type="submit"
        disabled={loading || oauthLoading !== null}
        className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-ink-inverse shadow-xs transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading
          ? "Please wait..."
          : mode === "signin"
            ? "Sign in to AskDocx"
            : "Create free account"}
      </button>
    </form>
    </div>
  );
}
