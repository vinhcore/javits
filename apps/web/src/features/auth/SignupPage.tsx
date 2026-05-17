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
  name: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v ? v : undefined)),
  email: z.string().email('Email không hợp lệ'),
  password: z.string().min(8, 'Mật khẩu tối thiểu 8 ký tự').max(128),
});

type SignupResponse = { user: AuthUser; access: string; refresh: string };

export function SignupPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<{
    name?: string;
    email?: string;
    password?: string;
    form?: string;
  }>({});
  const [submitting, setSubmitting] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const parsed = schema.safeParse({ name, email, password });
    if (!parsed.success) {
      const f = parsed.error.flatten().fieldErrors;
      setErrors({ name: f.name?.[0], email: f.email?.[0], password: f.password?.[0] });
      return;
    }
    setErrors({});
    setSubmitting(true);
    try {
      const data = await api.post<SignupResponse>('/api/v1/auth/signup', parsed.data, {
        skipAuth: true,
      });
      setSession(data.user, data.access, data.refresh);
      navigate('/', { replace: true });
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.code === 'CONFLICT'
            ? 'Email này đã đăng ký. Hãy đăng nhập.'
            : err.message
          : 'Không thể kết nối. Thử lại sau.';
      setErrors({ form: msg });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      eyebrow="new"
      title={
        <>
          Wire up your
          <br />
          <span className="gradient-text">second brain</span>.
        </>
      }
      intro={
        <>
          One unified graph for expenses, habits, goals, and notes — paired with an AI coach that
          nudges only when it matters.
        </>
      }
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="ink-link text-ink underline-offset-4 hover:text-vermilion">
            Sign in
          </Link>
          .
        </>
      }
    >
      <h2 className="font-display font-semibold text-[1.75rem] leading-tight tracking-tight">
        Create account
      </h2>

      <GoogleButton label="Continue with Google" />

      <div className="rule font-mono text-[0.65rem] uppercase tracking-[0.18em]">
        <span>or with email</span>
      </div>

      <form onSubmit={onSubmit} noValidate className="space-y-6">
        <Field label="Name (optional)" error={errors.name}>
          <Input
            type="text"
            autoComplete="name"
            placeholder="What should we call you?"
            value={name}
            onChange={(e) => setName(e.target.value)}
            invalid={Boolean(errors.name)}
          />
        </Field>

        <Field label="Email" error={errors.email}>
          <Input
            type="email"
            autoComplete="email"
            placeholder="you@elsewhere.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            invalid={Boolean(errors.email)}
          />
        </Field>

        <Field label="Password" error={errors.password}>
          <Input
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            invalid={Boolean(errors.password)}
          />
        </Field>

        {errors.form && <p className="text-[0.88rem] text-[oklch(0.78_0.16_25)]">{errors.form}</p>}

        <Button type="submit" variant="seal" size="lg" disabled={submitting} className="w-full">
          {submitting ? 'Provisioning…' : 'Create account →'}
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
