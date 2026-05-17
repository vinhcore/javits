import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ApiError, api } from '@/shared/lib/api';
import { Button } from '@/shared/ui/Button';
import { Card, CardEyebrow, CardHeader, CardTitle } from '@/shared/ui/Card';
import { useTranslation } from 'react-i18next';

interface TelegramStatus {
  connected: boolean;
  username: string | null;
  firstName: string | null;
  linkedAt: string | null;
}

interface PairCodeResponse {
  code: string;
  deeplink: string;
  expiresAt: string;
}

const STATUS_KEY = ['telegram', 'status'] as const;

export function ConnectTelegram() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [pair, setPair] = useState<PairCodeResponse | null>(null);

  const { data: status, isLoading } = useQuery<TelegramStatus>({
    queryKey: STATUS_KEY,
    queryFn: () => api.get<TelegramStatus>('/api/v1/telegram/status'),
    // Poll while a pair link is open so UI flips to "Connected" automatically
    refetchInterval: (q) => (pair && !q.state.data?.connected ? 3000 : false),
  });

  const issueCode = useMutation({
    mutationFn: () => api.post<PairCodeResponse>('/api/v1/telegram/pair-code'),
    onSuccess: (data) => setPair(data),
  });

  const unlink = useMutation({
    mutationFn: () => api.delete<{ unlinked: boolean }>('/api/v1/telegram/status'),
    onSuccess: () => {
      setPair(null);
      qc.invalidateQueries({ queryKey: STATUS_KEY });
    },
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader>
          <CardEyebrow>{t('telegram.eyebrow', 'telegram')}</CardEyebrow>
        </CardHeader>
        <p className="font-serif italic text-ink-soft">
          {t('telegram.checking', 'Checking link…')}
        </p>
      </Card>
    );
  }

  if (status?.connected) {
    const handle = status.username ? `@${status.username}` : (status.firstName ?? 'Telegram');
    return (
      <Card>
        <CardHeader>
          <CardEyebrow>{t('telegram.linked_eyebrow', 'telegram · linked')}</CardEyebrow>
        </CardHeader>
        <CardTitle className="!text-[1.4rem]">
          {t('telegram.connected_as', 'Connected as')}{' '}
          <span className="gradient-text">{handle}</span>
        </CardTitle>
        <p className="mt-3 text-[0.92rem] text-ink-soft">
          {t('telegram.live_desc_1', 'Bot channel is live. You can now run ')}
          <code>/expense</code>, <code>/recent</code>
          {t('telegram.live_desc_2', ', and receive coach nudges on Telegram.')}
        </p>
        <Button
          variant="danger"
          size="sm"
          className="mt-5"
          onClick={() => unlink.mutate()}
          disabled={unlink.isPending}
        >
          {unlink.isPending
            ? t('telegram.unlinking', 'Unlinking…')
            : t('telegram.unlink', 'Unlink')}
        </Button>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardEyebrow>{t('telegram.channel_eyebrow', 'telegram · channel')}</CardEyebrow>
      </CardHeader>
      <CardTitle className="!text-[1.4rem]">
        {t('telegram.connect', 'Connect ')}
        <span className="gradient-text">{t('telegram.your_bot', 'your bot')}</span>
      </CardTitle>
      <p className="mt-3 text-[0.92rem] text-ink-soft">
        {t(
          'telegram.connect_desc',
          'One tap pairs this account with the Telegram bot. Send entries, get coach nudges, all from your phone — no app to install.',
        )}
      </p>

      {!pair && (
        <Button
          variant="seal"
          size="md"
          className="mt-5"
          onClick={() => issueCode.mutate()}
          disabled={issueCode.isPending}
        >
          {issueCode.isPending
            ? t('telegram.preparing', 'Preparing…')
            : t('telegram.connect_btn', 'Connect Telegram')}
        </Button>
      )}

      {pair && (
        <div className="mt-5 space-y-3">
          <a
            href={pair.deeplink}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 h-10 px-4 text-[0.88rem] font-medium rounded-[var(--radius-sm)] gradient-arc text-paper shadow-[0_0_0_1px_oklch(0.820_0.150_210/0.4),0_8px_24px_-12px_oklch(0.820_0.150_210/0.6)] hover:shadow-[0_0_0_1px_oklch(0.820_0.150_210/0.6),0_12px_32px_-8px_oklch(0.820_0.150_210/0.8)] transition-shadow"
          >
            {t('telegram.open_telegram', 'Open Telegram → finish pairing')}
          </a>
          <p className="inline-flex items-center gap-2 text-[0.85rem] text-ink-soft">
            <span className="pulse-dot" />{' '}
            {t('telegram.waiting', 'Waiting for handshake. Token expires ')}
            {new Date(pair.expiresAt).toLocaleTimeString()}.
          </p>
        </div>
      )}

      {issueCode.isError && (
        <p className="mt-3 text-[0.85rem] text-vermilion">
          {issueCode.error instanceof ApiError
            ? issueCode.error.message
            : t('telegram.error', 'Could not prepare pair link.')}
        </p>
      )}
    </Card>
  );
}
