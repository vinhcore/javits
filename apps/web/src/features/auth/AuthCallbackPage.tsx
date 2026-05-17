import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/shared/lib/auth-store';

/**
 * Lands here after Google OAuth roundtrip.
 * URL fragment carries either:
 *   #s=<base64-url-json:{access,refresh,user}>   on success
 *   #error=<reason>                              on failure
 */
export function AuthCallbackPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [error, setError] = useState<string | null>(null);
  const consumed = useRef(false);

  useEffect(() => {
    if (consumed.current) return;
    consumed.current = true;

    const hash = window.location.hash.replace(/^#/, '');
    const params = new URLSearchParams(hash);
    const errorParam = params.get('error');
    if (errorParam) {
      setError(prettifyError(errorParam));
      return;
    }

    const s = params.get('s');
    if (!s) {
      setError('Missing session payload.');
      return;
    }

    try {
      // base64url → bytes → UTF-8 string. Plain atob() returns a "binary
      // string" (each char = 1 byte) which mangles non-ASCII (Vietnamese,
      // emoji, etc.) — must run TextDecoder to get the actual UTF-8 chars.
      const b64 = s.replace(/-/g, '+').replace(/_/g, '/');
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const json = new TextDecoder('utf-8').decode(bytes);
      const decoded = JSON.parse(json) as {
        access: string;
        refresh: string;
        user: { id: string; email: string; name: string | null };
      };
      setSession(decoded.user, decoded.access, decoded.refresh);
      // Replace history so the fragment never re-fires; then go home.
      window.history.replaceState(null, '', '/');
      navigate('/', { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not decode session.');
    }
  }, [navigate, setSession]);

  if (error) {
    return (
      <div className="min-h-screen grid place-items-center p-8">
        <div className="max-w-md text-center space-y-4">
          <div className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-vermilion inline-flex items-center gap-2">
            <span className="pulse-dot" /> handshake failed
          </div>
          <h1 className="font-display font-semibold text-[1.6rem]">Couldn't complete sign-in</h1>
          <p className="text-ink-soft">{error}</p>
          <Link to="/login" className="inline-block ink-link text-ink hover:text-vermilion">
            ← Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen grid place-items-center">
      <div className="text-center space-y-3">
        <div className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-vermilion inline-flex items-center gap-2">
          <span className="pulse-dot" /> establishing session
        </div>
        <p className="font-display text-[1.4rem]">
          <span className="gradient-text">Signing you in…</span>
        </p>
      </div>
    </div>
  );
}

function prettifyError(code: string): string {
  switch (code) {
    case 'invalid_state':
      return 'CSRF state mismatch — please try again from the sign-in page.';
    case 'missing_params':
      return 'Google did not return the expected response.';
    case 'no_email':
    case 'email_not_verified':
      return 'Your Google account does not have a verified email.';
    case 'access_denied':
      return 'You denied access to your Google account.';
    default:
      return code;
  }
}
