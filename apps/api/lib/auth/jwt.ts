import { SignJWT, jwtVerify } from 'jose';
import { env } from '../env';

const accessSecret = new TextEncoder().encode(env.JWT_SECRET);
const refreshSecret = new TextEncoder().encode(env.JWT_REFRESH_SECRET);

const ALG = 'HS256';

export interface AccessClaims {
  sub: string; // user id
  email: string;
  iat?: number;
  exp?: number;
}

export interface RefreshClaims {
  sub: string;
  jti: string;
  iat?: number;
  exp?: number;
}

export async function signAccess(claims: { sub: string; email: string }): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: ALG })
    .setIssuedAt()
    .setExpirationTime(`${env.JWT_ACCESS_TTL}s`)
    .sign(accessSecret);
}

export async function signRefresh(claims: { sub: string; jti: string }): Promise<string> {
  return new SignJWT({ ...claims })
    .setProtectedHeader({ alg: ALG })
    .setIssuedAt()
    .setExpirationTime(`${env.JWT_REFRESH_TTL}s`)
    .sign(refreshSecret);
}

export async function verifyAccess(token: string): Promise<AccessClaims> {
  const { payload } = await jwtVerify(token, accessSecret, { algorithms: [ALG] });
  return payload as unknown as AccessClaims;
}

export async function verifyRefresh(token: string): Promise<RefreshClaims> {
  const { payload } = await jwtVerify(token, refreshSecret, { algorithms: [ALG] });
  return payload as unknown as RefreshClaims;
}
