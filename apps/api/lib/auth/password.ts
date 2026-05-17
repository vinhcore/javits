import { hash, verify, type Algorithm } from '@node-rs/argon2';

/**
 * Argon2id parameters — OWASP 2024 recommendation.
 * 19 MiB memory, 2 iterations, 1 lane → ~50ms on modern CPU.
 */
const argonOptions = {
  algorithm: 2 as Algorithm, // Argon2id — const enum value, type-only import keeps isolatedModules happy
  memoryCost: 19_456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

export async function hashPassword(plain: string): Promise<string> {
  return hash(plain, argonOptions);
}

export async function verifyPassword(plain: string, hashStr: string): Promise<boolean> {
  try {
    return await verify(hashStr, plain);
  } catch {
    return false;
  }
}
