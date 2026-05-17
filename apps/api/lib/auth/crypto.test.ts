import { beforeAll, describe, expect, it } from 'vitest';

beforeAll(() => {
  // Set a deterministic 32-byte hex key BEFORE env.ts gets imported.
  // (env.ts runs Zod validation at module load, so missing/invalid would throw.)
  process.env.LLM_CONFIG_ENC_KEY ??= 'a'.repeat(64);
});

const { encryptSecret, decryptSecret, hintFromSecret } = await import('./crypto');

describe('encryptSecret / decryptSecret', () => {
  it('roundtrips a typical API key', () => {
    const plain = 'sk-ant-1234567890abcdefghij';
    const cipher = encryptSecret(plain);
    expect(cipher).not.toContain(plain);
    expect(cipher.split('.')).toHaveLength(3);
    expect(decryptSecret(cipher)).toBe(plain);
  });

  it('produces different ciphertext for the same plaintext (fresh IV)', () => {
    const plain = 'sk-test';
    expect(encryptSecret(plain)).not.toBe(encryptSecret(plain));
  });

  it('throws on tampered ciphertext (auth tag mismatch)', () => {
    const cipher = encryptSecret('hello');
    const [iv, tag, enc] = cipher.split('.') as [string, string, string];
    const tampered = [iv, tag, Buffer.from(enc + 'AA', 'base64url').toString('base64url')].join(
      '.',
    );
    expect(() => decryptSecret(tampered)).toThrow();
  });

  it('throws on malformed payload', () => {
    expect(() => decryptSecret('not.valid')).toThrow(/Malformed/);
  });
});

describe('hintFromSecret', () => {
  it('returns last 4 chars for long keys', () => {
    expect(hintFromSecret('sk-ant-abcdefghij')).toBe('ghij');
  });
  it('returns the whole string when ≤ 4 chars', () => {
    expect(hintFromSecret('xy')).toBe('xy');
  });
});
