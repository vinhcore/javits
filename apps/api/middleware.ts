import { NextResponse, type NextRequest } from 'next/server';

/**
 * Baseline security headers + dev-friendly CORS.
 *
 * Production: Caddy serves web + api on the same origin → CORS headers
 * become a no-op. In local dev (web :5173, api :3001) we explicitly allow
 * the configured WEB_BASE_URL so the SPA can call /api/* with credentials.
 */

const WEB_ORIGIN = process.env.WEB_BASE_URL ?? 'http://localhost:5173';
const ALLOWED_HEADERS =
  'authorization, content-type, x-key-id, x-timestamp, x-signature, x-user-id';

function withSecurityHeaders(res: NextResponse): NextResponse {
  res.headers.set('X-Content-Type-Options', 'nosniff');
  res.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.headers.set('X-Frame-Options', 'DENY');
  res.headers.set('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  return res;
}

function withCors(res: NextResponse, origin: string | null): NextResponse {
  // Allow configured origin or common localhost variants in dev
  const isAllowed = origin === WEB_ORIGIN || 
                   (process.env.NODE_ENV === 'development' && 
                    origin?.match(/^http:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0):/));

  if (origin && isAllowed) {
    res.headers.set('Access-Control-Allow-Origin', origin);
    res.headers.set('Access-Control-Allow-Credentials', 'true');
    res.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.headers.set('Access-Control-Allow-Headers', ALLOWED_HEADERS);
    res.headers.set('Access-Control-Max-Age', '600');
    res.headers.set('Vary', 'Origin');
  }
  return res;
}

export function middleware(req: NextRequest) {
  const origin = req.headers.get('origin');

  // Preflight short-circuit
  if (req.method === 'OPTIONS') {
    const res = new NextResponse(null, { status: 204 });
    return withSecurityHeaders(withCors(res, origin));
  }

  const res = NextResponse.next();
  return withSecurityHeaders(withCors(res, origin));
}

export const config = {
  matcher: ['/api/:path*'],
};
