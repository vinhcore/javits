import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { env } from '../env';

/**
 * Symmetric encryption for secrets stored at rest (e.g. user-supplied LLM
 * API keys). Uses AES-256-GCM with a single master key from
 * `LLM_CONFIG_ENC_KEY` (32 bytes / 64 hex chars). Each ciphertext carries a
 * fresh 12-byte IV plus the 16-byte auth tag — output format is:
 *
 *   base64url(iv) "." base64url(authTag) "." base64url(cipher)
 *
 * Rotating the master key invalidates every existing record; do that only
 * with a planned re-encryption migration.
 */

const ALGO = 'aes-256-gcm';
const IV_BYTES = 12;

let _key: Buffer | null = null;
function key(): Buffer {
  if (!_key) _key = Buffer.from(env.LLM_CONFIG_ENC_KEY, 'hex');
  return _key;
}

export function encryptSecret(plain: string): string {
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key(), iv);
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv.toString('base64url'), tag.toString('base64url'), enc.toString('base64url')].join('.');
}

export function decryptSecret(payload: string): string {
  const parts = payload.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed encrypted payload');
  }
  const [ivB64, tagB64, encB64] = parts as [string, string, string];
  const iv = Buffer.from(ivB64, 'base64url');
  const tag = Buffer.from(tagB64, 'base64url');
  const enc = Buffer.from(encB64, 'base64url');
  const decipher = createDecipheriv(ALGO, key(), iv);
  decipher.setAuthTag(tag);
  const dec = Buffer.concat([decipher.update(enc), decipher.final()]);
  return dec.toString('utf8');
}

/** Last 4 chars of the plain key, used for UI display (`•••• abcd`). */
export function hintFromSecret(plain: string): string {
  return plain.length <= 4 ? plain : plain.slice(-4);
}
