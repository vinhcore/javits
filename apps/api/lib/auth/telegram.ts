import { createHmac } from 'node:crypto';
import { env } from '../env';

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_premium?: boolean;
}

/**
 * Validates initData from Telegram Mini App.
 * See: https://core.telegram.org/bots/webapps#validating-data-received-via-the-web-app
 */
export function verifyTelegramInitData(initData: string): {
  isValid: boolean;
  user?: TelegramUser;
} {
  const urlParams = new URLSearchParams(initData);
  const hash = urlParams.get('hash');
  if (!hash) return { isValid: false };

  // 1. Sort all keys except hash
  const keys = Array.from(urlParams.keys())
    .filter((k) => k !== 'hash')
    .sort();
  
  const dataCheckString = keys
    .map((k) => `${k}=${urlParams.get(k)}`)
    .join('\n');

  // 2. Secret key is HMAC-SHA256 of bot token with constant key "WebAppData"
  const secretKey = createHmac('sha256', 'WebAppData')
    .update(env.TELEGRAM_BOT_TOKEN)
    .digest();

  // 3. Calculated hash
  const calculatedHash = createHmac('sha256', secretKey)
    .update(dataCheckString)
    .digest('hex');

  const isValid = calculatedHash === hash;
  
  if (!isValid) return { isValid: false };

  try {
    const userStr = urlParams.get('user');
    const user = userStr ? (JSON.parse(userStr) as TelegramUser) : undefined;
    return { isValid: true, user };
  } catch {
    return { isValid: true };
  }
}
