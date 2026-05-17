import { createHmac, timingSafeEqual, createHash } from 'node:crypto';
import { env } from '../env';
import { Errors } from '../http/error';

/**
 * HMAC-SHA256 cho channel bot ↔ api.
 *
 * Canonical string:
 *     METHOD\nPATH\nTIMESTAMP\nsha256(BODY)
 *
 * Headers (request):
 *     X-Key-Id     : key identifier (rotation-friendly)
 *     X-Timestamp  : ms epoch as string
 *     X-Signature  : hex(HMAC-SHA256(secret, canonical))
 */

const MAX_SKEW_MS = 5 * 60 * 1000;

export interface HmacHeaders {
  keyId: string;
  timestamp: string;
  signature: string;
}

function canonicalize(method: string, path: string, timestamp: string, body: string): string {
  const bodyHash = createHash('sha256').update(body).digest('hex');
  return `${method.toUpperCase()}\n${path}\n${timestamp}\n${bodyHash}`;
}

/**
 * Tạo signature — dùng cho test/internal client. Bot Python tự implement
 * theo cùng spec.
 */
export function sign(opts: {
  method: string;
  path: string;
  body: string;
  keyId?: string;
  secret?: string;
  timestamp?: string;
}): HmacHeaders {
  const keyId = opts.keyId ?? env.INTERNAL_API_KEY_ID;
  const secret = opts.secret ?? env.INTERNAL_API_KEY;
  const timestamp = opts.timestamp ?? Date.now().toString();
  const canonical = canonicalize(opts.method, opts.path, timestamp, opts.body);
  const signature = createHmac('sha256', secret).update(canonical).digest('hex');
  return { keyId, timestamp, signature };
}

/**
 * Verify signature. Throws AppError on failure (timing-safe compare).
 */
export function verify(opts: {
  method: string;
  path: string;
  body: string;
  headers: HmacHeaders;
}): void {
  const { keyId, timestamp, signature } = opts.headers;

  if (!keyId || keyId !== env.INTERNAL_API_KEY_ID) {
    throw Errors.unauthorized('Invalid key id');
  }

  const ts = Number(timestamp);
  if (!Number.isFinite(ts) || Math.abs(Date.now() - ts) > MAX_SKEW_MS) {
    throw Errors.unauthorized('Timestamp skew exceeded');
  }

  if (!signature) throw Errors.unauthorized('Missing signature');

  const expected = createHmac('sha256', env.INTERNAL_API_KEY)
    .update(canonicalize(opts.method, opts.path, timestamp, opts.body))
    .digest('hex');

  let a: Buffer;
  let b: Buffer;
  try {
    a = Buffer.from(expected, 'hex');
    b = Buffer.from(signature, 'hex');
  } catch {
    throw Errors.unauthorized('Malformed signature');
  }

  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    throw Errors.unauthorized('Invalid signature');
  }
}
