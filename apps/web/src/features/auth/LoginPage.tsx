import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { api, ApiError } from '@/shared/lib/api';
import { useAuthStore, type AuthUser } from '@/shared/lib/auth-store';
import { AuthLayout } from './AuthLayout';
import { GoogleButton } from './GoogleButton';
import { Button } from '@/shared/ui/Button';
import { Input } from '@/shared/ui/Input';

const schema = z.object({
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(1, 'Bắt buộc'),
});

type LoginResponse = { user: AuthUser; access: string; refresh: string };

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{ email?: string; password?: string; form?: string }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ email, password });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ email: f.email?.[0], password: f.password?.[0] });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const data = await api.post<LoginResponse>('/api/v1/auth/login', parsed.data, {
        skipAuth: true,
      });
      setSession(data.user, data.access, data.refresh);
      navigate('/', { replace: true });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.code === 'UNAUTHORIZED'
            ? 'Email hoặc mật khẩu không đúng.'
            : err.message
          : 'Không thể kết nối. Thử lại sau.';
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="resume"
      title={
        <>
          Welcome
          <br />
          <span className="gradient-text">back</span>.
        </>
      }
      intro={
        <>
          Resume your second brain — habits, ledger, notes, and the AI coach all picked up exactly
          where you paused.
        </>
      }
      footer={
        <>
          New here?{' '}
          <Link to="/signup" className="ink-link text-ink underline-offset-4 hover:text-vermilion">
            Create an account
          </Link>
          .
        </>
      }
    >
      <h2 className="font-display font-semibold text-[1.75rem] leading-tight tracking-tight">
        Sign in
      </h2>

      <GoogleButton />

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.18em]">
        <span>or with email</span>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@elsewhere.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={Boolean(errors.email)}
            autoFocus
          />
        </Field>

        <Field label="Password" error={errors.password}>
          <Input
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={Boolean(errors.password)}
          />
        </Field>

        {errors.form && <p className="text-[0.88rem] text-[oklch(0.78_0.16_25)]">{errors.form}</p>}

        <Button type="submit" variant="seal" size="lg" disabled={submitting} className="w-full">
          {submitting ? 'Authenticating…' : 'Sign in →'}
        </Button>
      </form>
    </AuthLayout>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5">
      <span className="font-mono text-[0.66rem] uppercase tracking-[0.18em] text-ink-soft">
        {label}
      </span>
      {children}
      {error && <span className="block text-[0.8rem] text-[oklch(0.78_0.16_25)]">{error}</span>}
    </label>
  );
}
