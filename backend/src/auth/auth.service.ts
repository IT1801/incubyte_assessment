import type { Config } from '../config.js';
import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import { issueAccessToken } from './access-tokens.js';
import { refreshTokens, users } from './auth.tables.js';
import { hashPassword } from './passwords.js';
import { generateRefreshToken, hashRefreshToken, refreshTokenExpiry } from './refresh-tokens.js';

export type AuthDeps = { db: Db; clock: Clock; config: Config };

type RegisterInput = { name: string; email: string; password: string };

export async function register({ db, clock, config }: AuthDeps, input: RegisterInput) {
  const [user] = await db
    .insert(users)
    .values({ name: input.name, email: input.email, passwordHash: await hashPassword(input.password) })
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role });
  if (!user) throw new Error('User insert returned no row');
  const accessToken = await issueAccessToken({ userId: user.id, role: user.role }, config.JWT_SECRET, clock);
  const refreshToken = { token: generateRefreshToken(), expiresAt: refreshTokenExpiry(clock.now()) };
  await db.insert(refreshTokens).values({
    userId: user.id,
    tokenHash: hashRefreshToken(refreshToken.token),
    expiresAt: refreshToken.expiresAt,
  });
  return { accessToken, user, refreshToken };
}
