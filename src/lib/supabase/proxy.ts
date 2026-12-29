import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { buildCspHeader } from "@/lib/security/csp";
import { getSupabasePublicConfig } from "./config";

const PROTECTED_PREFIXES = ["/dashboard", "/docs", "/workspace"];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
  );
}

function applySecurityHeaders(
  response: NextResponse,
  nonce: string,
  pathname: string,
  supabaseUrl?: string
): NextResponse {
  const csp = buildCspHeader({
    nonce,
    supabaseUrl,
    isDev: process.env.NODE_ENV === "development",
    staticPage: pathname === "/",
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("x-nonce", nonce);
  return response;
}

export async function updateSession(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const config = getSupabasePublicConfig();

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);

  if (!config) {
    if (isProtectedPath(request.nextUrl.pathname)) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      return applySecurityHeaders(
        NextResponse.redirect(loginUrl),
        nonce,
        request.nextUrl.pathname
      );
    }
    return applySecurityHeaders(
      NextResponse.next({ request: { headers: requestHeaders } }),
      nonce,
      request.nextUrl.pathname
    );
  }

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  const supabase = createServerClient(config.url, config.anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        supabaseResponse = NextResponse.next({
          request: { headers: requestHeaders },
        });
        for (const { name, value, options } of cookiesToSet) {
          supabaseResponse.cookies.set(name, value, options);
        }
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  if (!user && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("next", pathname);
    return applySecurityHeaders(
      NextResponse.redirect(loginUrl),
      nonce,
      pathname,
      config.url
    );
  }

  if (user && pathname === "/login") {
    const dashboardUrl = request.nextUrl.clone();
    dashboardUrl.pathname = "/dashboard";
    dashboardUrl.search = "";
    return applySecurityHeaders(
      NextResponse.redirect(dashboardUrl),
      nonce,
      pathname,
      config.url
    );
  }

  return applySecurityHeaders(supabaseResponse, nonce, pathname, config.url);
}
