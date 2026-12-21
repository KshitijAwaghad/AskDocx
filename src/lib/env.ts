export interface PublicEnv {
  NEXT_PUBLIC_SUPABASE_URL: string;
  NEXT_PUBLIC_SUPABASE_ANON_KEY: string;
  NEXT_PUBLIC_APP_URL: string;
}

export interface ServerEnv extends PublicEnv {
  SUPABASE_SERVICE_ROLE_KEY: string;
  GOOGLE_GENERATIVE_AI_API_KEY: string;
}

function readRequired(
  source: Record<string, string | undefined>,
  key: string
): string {
  const value = source[key]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return value;
}

export function getPublicEnv(
  source: Record<string, string | undefined> = process.env
): PublicEnv {
  return {
    NEXT_PUBLIC_SUPABASE_URL: readRequired(source, "NEXT_PUBLIC_SUPABASE_URL"),
    NEXT_PUBLIC_SUPABASE_ANON_KEY: readRequired(
      source,
      "NEXT_PUBLIC_SUPABASE_ANON_KEY"
    ),
    NEXT_PUBLIC_APP_URL:
      source.NEXT_PUBLIC_APP_URL?.trim() || "http://localhost:3000",
  };
}

export function getServerEnv(
  source: Record<string, string | undefined> = process.env
): ServerEnv {
  return {
    ...getPublicEnv(source),
    SUPABASE_SERVICE_ROLE_KEY: readRequired(
      source,
      "SUPABASE_SERVICE_ROLE_KEY"
    ),
    GOOGLE_GENERATIVE_AI_API_KEY: readRequired(
      source,
      "GOOGLE_GENERATIVE_AI_API_KEY"
    ),
  };
}
