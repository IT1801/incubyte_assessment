import { jwtVerify, SignJWT } from 'jose';
import type { Clock } from '../shared/clock.js';

const ACCESS_TOKEN_LIFETIME_SECONDS = 15 * 60;
const ALGORITHM = 'HS256';

export type AccessTokenClaims = { userId: string; role: string };

export function issueAccessToken(claims: AccessTokenClaims, secret: string, clock: Clock): Promise<string> {
  const issuedAt = Math.floor(clock.now().getTime() / 1000);
  return new SignJWT({ role: claims.role })
    .setProtectedHeader({ alg: ALGORITHM })
    .setSubject(claims.userId)
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ACCESS_TOKEN_LIFETIME_SECONDS)
    .sign(encodeSecret(secret));
}

export async function verifyAccessToken(token: string, secret: string, clock: Clock): Promise<AccessTokenClaims> {
  const { payload } = await jwtVerify(token, encodeSecret(secret), {
    algorithms: [ALGORITHM],
    currentDate: clock.now(),
  });
  return { userId: String(payload.sub), role: String(payload.role) };
}

function encodeSecret(secret: string): Uint8Array {
  return new TextEncoder().encode(secret);
}
