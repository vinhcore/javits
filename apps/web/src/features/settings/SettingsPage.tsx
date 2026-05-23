import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api, ApiError } from '@/shared/lib/api';
import { Button } from '@/shared/ui/Button';
import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { Input } from '@/shared/ui/Input';
import { Marginalia } from '@/shared/ui/Marginalia';

type Provider = 'anthropic' | 'gemini' | 'openai' | 'groq';

interface LlmConfigView {
  provider: Provider;
  model: string | null;
  apiKeyHint: string;
  updatedAt: string;
}

const PROVIDER_LABELS: Record<Provider, string> = {
  anthropic: 'Anthropic (Claude)',
  gemini: 'Google Gemini',
  openai: 'OpenAI (GPT)',
  groq: 'Groq (Llama)',
};

const MODEL_PLACEHOLDER: Record<Provider, string> = {
  anthropic: 'claude-sonnet-4-6',
  gemini: 'gemini-2.0-flash',
  openai: 'gpt-4o-mini',
  groq: 'llama-3.3-70b-versatile',
};

const PROVIDER_KEY_LINKS: Record<Provider, { label: string; url: string }> = {
  anthropic: {
    label: 'Anthropic Console',
    url: 'https://console.anthropic.com/settings/keys',
  },
  gemini: {
    label: 'Google AI Studio',
    url: 'https://aistudio.google.com/app/apikey',
  },
  openai: {
    label: 'OpenAI Platform',
    url: 'https://platform.openai.com/api-keys',
  },
  groq: {
    label: 'Groq Console',
    url: 'https://console.groq.com/keys',
  },
};

interface GoogleConnectionView {
  email: string;
  enableNotifications: boolean;
  gmailSummaryTime: string | null;
}

export function SettingsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const configQuery = useQuery({
    queryKey: ['settings', 'llm'],
    queryFn: () => api.get<{ config: LlmConfigView | null }>('/api/v1/settings/llm'),
  });

  const existing = configQuery.data?.config ?? null;

  const [googleConnectedNotice, setGoogleConnectedNotice] = useState(false);

  useEffect(() => {
    if (window.location.hash === '#google=connected') {
      window.location.hash = ''; // Clear hash
      setGoogleConnectedNotice(true);
      qc.invalidateQueries({ queryKey: ['settings', 'google'] });
      setTimeout(() => setGoogleConnectedNotice(false), 5000);
    }
  }, [qc]);

  const googleQuery = useQuery({
    queryKey: ['settings', 'google'],
    queryFn: () => api.get<{ connection: GoogleConnectionView | null }>('/api/v1/settings/google'),
  });

  const googleConn = googleQuery.data?.connection ?? null;

  const connectGoogle = useMutation({
    mutationFn: () => api.get<{ authUrl: string }>('/api/v1/settings/google/auth-url'),
    onSuccess: (data) => {
      window.location.href = data.authUrl;
    },
  });

  const updateGoogle = useMutation({
    mutationFn: (input: { enableNotifications?: boolean; gmailSummaryTime?: string | null }) =>
      api.put<{ connection: GoogleConnectionView }>('/api/v1/settings/google', input),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings', 'google'] });
    },
  });

  const disconnectGoogle = useMutation({
    mutationFn: () => api.delete('/api/v1/settings/google'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['settings', 'google'] });
    },
  });

  const [provider, setProvider] = useState<Provider>('anthropic');
  const [apiKey, setApiKey] = useState('');
  const [model, setModel] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (existing) {
      setProvider(existing.provider);
      setModel(existing.model ?? '');
    }
  }, [existing]);

  const save = useMutation({
    mutationFn: (input: { provider: Provider; apiKey: string; model?: string }) =>
      api.put<{ config: LlmConfigView }>('/api/v1/settings/llm', input),
    onSuccess: () => {
      setApiKey('');
      setError(null);
      setSaved(true);
      qc.invalidateQueries({ queryKey: ['settings', 'llm'] });
      setTimeout(() => setSaved(false), 2500);
    },
    onError: (e) => {
      setError(
        e instanceof ApiError ? e.message : t('settings.save_error', 'Không lưu được. Thử lại.'),
      );
    },
  });

  const remove = useMutation({
    mutationFn: () => api.delete('/api/v1/settings/llm'),
    onSuccess: () => {
      setProvider('anthropic');
      setApiKey('');
      setModel('');
      setError(null);
      qc.invalidateQueries({ queryKey: ['settings', 'llm'] });
    },
  });

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!apiKey.trim()) {
      setError(
        t(
          'settings.empty_key_error',
          'Hãy dán API key (chỉ lưu lần này, lần sau khỏi phải nhập lại).',
        ),
      );
      return;
    }
    save.mutate({
      provider,
      apiKey: apiKey.trim(),
      ...(model.trim() ? { model: model.trim() } : {}),
    });
  }

  return (
    <article className="space-y-12">
      {/* === Masthead === */}
      <header className="grid grid-cols-12 gap-6 items-end">
        <div className="col-span-12 md:col-span-9">
          <div className="font-mono text-[0.7rem] uppercase tracking-[0.22em] text-vermilion mb-3">
            {t('settings.eyebrow', 'settings · language model')}
          </div>
          <h1 className="font-display text-[clamp(2.25rem,5.5vw,4rem)] leading-[0.98] tracking-[-0.015em]">
            {t('settings.title_1', 'Bring your own ')}
            <em className="text-vermilion">{t('settings.title_2', 'key')}</em>.
          </h1>
          <p className="mt-4 font-serif italic text-[1.05rem] text-ink-soft max-w-[58ch]">
            {t(
              'settings.intro',
              'Bot dùng key này để hiểu tin nhắn — phân loại expense, tính ngân sách, và sau này là coach. Key được mã hoá trước khi lưu.',
            )}
          </p>
        </div>
      </header>

      {/* === Form === */}
      <Card>
        <CardHeader>
          <CardTitle>{t('settings.card_title', 'Provider & key.')}</CardTitle>
          <CardEyebrow>{t('settings.card_eyebrow', 'configure')}</CardEyebrow>
        </CardHeader>

        <form onSubmit={onSubmit} className="grid grid-cols-12 gap-6">
          {/* Provider radio */}
          <fieldset className="col-span-12 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {(Object.keys(PROVIDER_LABELS) as Provider[]).map((p) => {
              const active = provider === p;
              return (
                <label
                  key={p}
                  className={
                    'cursor-pointer rounded-[var(--radius-sm)] border px-4 py-3 transition-colors ' +
                    (active
                      ? 'border-vermilion bg-[oklch(1_0_0_/_0.04)] text-ink'
                      : 'border-ink/15 hover:border-ink/30 text-ink-soft')
                  }
                >
                  <input
                    type="radio"
                    name="provider"
                    value={p}
                    checked={active}
                    onChange={() => setProvider(p)}
                    className="sr-only"
                  />
                  <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-faint">
                    provider
                  </div>
                  <div className="font-display text-[1rem] mt-1">{PROVIDER_LABELS[p]}</div>
                </label>
              );
            })}
          </fieldset>

          {/* Existing hint */}
          {existing && (
            <div className="col-span-12 font-mono text-[0.78rem] text-ink-soft">
              {t('settings.saved_prefix', 'Đã lưu: ')}
              {PROVIDER_LABELS[existing.provider]} · {t('settings.key', 'key')}{' '}
              <span className="text-ink">•••• {existing.apiKeyHint}</span>
              {existing.model ? ` · ${t('settings.model', 'model')} ${existing.model}` : ''}
            </div>
          )}

          <div className="col-span-12 sm:col-span-7 space-y-1.5">
            <label className="block font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
              {t('settings.api_key_label', 'API key')}{' '}
              {existing && (
                <em className="text-ink-faint">({t('settings.rotate_hint', 'dán mới để xoay')})</em>
              )}
            </label>
            <Input
              type="password"
              autoComplete="off"
              placeholder={
                provider === 'anthropic'
                  ? 'sk-ant-...'
                  : provider === 'openai'
                    ? 'sk-...'
                    : provider === 'groq'
                      ? 'gsk_...'
                      : 'AIza...'
              }
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
            />
            <div className="text-[0.78rem] text-ink-soft font-serif italic flex items-center gap-1.5 mt-1">
              <span>{t('settings.get_key_label', 'Lấy API key tại:')}</span>
              <a
                href={PROVIDER_KEY_LINKS[provider].url}
                target="_blank"
                rel="noreferrer"
                className="text-vermilion hover:underline font-mono text-[0.74rem] uppercase tracking-[0.05em] not-italic transition-colors"
              >
                {PROVIDER_KEY_LINKS[provider].label} ↗
              </a>
            </div>
          </div>
          <label className="col-span-12 sm:col-span-5 block">
            <span className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
              Model (optional)
            </span>
            <Input
              placeholder={MODEL_PLACEHOLDER[provider]}
              value={model}
              onChange={(e) => setModel(e.target.value)}
            />
          </label>

          <div className="col-span-12 flex flex-wrap gap-3 items-center">
            <Button type="submit" variant="seal" disabled={save.isPending}>
              {save.isPending
                ? t('settings.sealing', 'Sealing…')
                : existing
                  ? t('settings.update_key', 'Update key')
                  : t('settings.save_key', 'Save key')}
            </Button>
            {existing && (
              <Button
                type="button"
                variant="ghost"
                onClick={() => remove.mutate()}
                disabled={remove.isPending}
              >
                {remove.isPending
                  ? t('settings.removing', 'Removing…')
                  : t('settings.remove', 'Remove')}
              </Button>
            )}
            {saved && (
              <span className="font-serif italic text-[0.95rem] text-ink-soft">
                {t('settings.saved', '✓ Saved.')}
              </span>
            )}
            {error && (
              <span className="font-serif italic text-[0.95rem] text-vermilion">{error}</span>
            )}
          </div>
        </form>
      </Card>

      {/* === Google Connection Card === */}
      <Card>
        <CardHeader>
          <CardTitle>Tích hợp Google & Gmail</CardTitle>
          <CardEyebrow>integrations</CardEyebrow>
        </CardHeader>

        <div className="grid grid-cols-12 gap-6">
          {googleConnectedNotice && (
            <div className="col-span-12 p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-[var(--radius-sm)] text-emerald-600 text-[0.95rem] font-serif italic">
              ✓ Kết nối Google/Gmail thành công!
            </div>
          )}

          {googleConn ? (
            <div className="col-span-12 space-y-6">
              <div className="flex items-center justify-between border-b border-ink/10 pb-4">
                <div>
                  <div className="font-mono text-[0.65rem] uppercase tracking-[0.2em] text-ink-faint">
                    Tài khoản đã kết nối
                  </div>
                  <div className="text-[1.1rem] font-display mt-1 flex items-center gap-2">
                    <span className="text-emerald-500">●</span> {googleConn.email}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    if (confirm("Bạn có chắc chắn muốn hủy kết nối tài khoản Google?")) {
                      disconnectGoogle.mutate();
                    }
                  }}
                  disabled={disconnectGoogle.isPending}
                >
                  {disconnectGoogle.isPending ? 'Đang hủy…' : 'Hủy kết nối'}
                </Button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      className="mt-1 checkbox accent-vermilion"
                      checked={googleConn.enableNotifications}
                      onChange={(e) =>
                        updateGoogle.mutate({ enableNotifications: e.target.checked })
                      }
                      disabled={updateGoogle.isPending}
                    />
                    <div>
                      <span className="font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft block">
                        Nhận báo cáo Telegram
                      </span>
                      <span className="text-[0.9rem] text-ink-soft">
                        Tự động gửi bản tóm tắt Gmail hàng ngày qua Telegram.
                      </span>
                    </div>
                  </label>
                </div>

                {googleConn.enableNotifications && (
                  <div className="space-y-1.5">
                    <label className="block font-mono text-[0.68rem] uppercase tracking-[0.22em] text-ink-soft">
                      Giờ thông báo hàng ngày (GMT+7)
                    </label>
                    <div className="flex gap-2">
                      <Input
                        type="time"
                        value={googleConn.gmailSummaryTime || '08:00'}
                        onChange={(e) =>
                          updateGoogle.mutate({ gmailSummaryTime: e.target.value })
                        }
                        disabled={updateGoogle.isPending}
                        className="max-w-[150px]"
                      />
                    </div>
                    <div className="text-[0.75rem] text-ink-faint font-mono">
                      Mặc định là 08:00 sáng.
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="col-span-12 py-2 space-y-4">
              <p className="text-[0.95rem] text-ink-soft max-w-[60ch]">
                Kết nối tài khoản Google để trợ lý có thể đọc hòm thư Gmail của bạn, lọc ra các email quan trọng và tự động gửi bản tóm tắt qua Telegram hàng ngày.
              </p>
              <Button
                type="button"
                variant="seal"
                onClick={() => connectGoogle.mutate()}
                disabled={connectGoogle.isPending}
              >
                {connectGoogle.isPending ? 'Đang chuyển hướng…' : 'Kết nối Google / Gmail'}
              </Button>
            </div>
          )}
        </div>
      </Card>

      <Marginalia number="i">
        {t(
          'settings.marginalia',
          'Key của bạn được mã hoá AES-256-GCM bằng master key trên server, và chỉ giải mã khi bot/web cần gọi LLM. Server không log key, không gửi ra ngoài. Đổi key bất cứ lúc nào — cũ tự động bị thay.',
        )}
      </Marginalia>
    </article>
  );
}
