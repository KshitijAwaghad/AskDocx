export function buildCspHeader(params: {
  nonce: string;
  supabaseUrl?: string;
  isDev?: boolean;
  staticPage?: boolean;
}): string {
  const { nonce, supabaseUrl, isDev = false, staticPage = false } = params;

  let supabaseOrigin = "";
  if (supabaseUrl) {
    try {
      supabaseOrigin = new URL(supabaseUrl).origin;
    } catch {
      supabaseOrigin = "";
    }
  }

  const scriptDirectives = [
    "'self'",
    staticPage ? "'unsafe-inline'" : `'nonce-${nonce}'`,
    ...(isDev ? ["'unsafe-eval'"] : []),
  ].join(" ");

  const connectDirectives = ["'self'", supabaseOrigin]
    .filter(Boolean)
    .join(" ");

  const frameDirectives = ["'self'", supabaseOrigin]
    .filter(Boolean)
    .join(" ");

  const directives = [
    "default-src 'self'",
    `script-src ${scriptDirectives}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectDirectives}`,
    `frame-src ${frameDirectives}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];

  return directives.join("; ");
}
