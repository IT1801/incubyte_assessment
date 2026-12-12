import type { Config } from '../config.js';
import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import { issueAccessToken } from './access-tokens.js';
import { findUserByEmail, insertRefreshToken, insertUser } from './auth.repository.js';
import { hashPassword } from './passwords.js';
import { generateRefreshToken, hashRefreshToken, refreshTokenExpiry } from './refresh-tokens.js';

export type AuthDeps = { db: Db; clock: Clock; config: Config };

type RegisterInput = { name: string; email: string; password: string };
type LoginInput = { email: string; password: string };

export async function register({ db, clock, config }: AuthDeps, input: RegisterInput) {
  const user = await insertUser(db, {
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
  });
  const accessToken = await issueAccessToken({ userId: user.id, role: user.role }, config.JWT_SECRET, clock);
  const refreshToken = { token: generateRefreshToken(), expiresAt: refreshTokenExpiry(clock.now()) };
  await insertRefreshToken(db, {
    userId: user.id,
    tokenHash: hashRefreshToken(refreshToken.token),
    expiresAt: refreshToken.expiresAt,
  });
  return { accessToken, user, refreshToken };
}

export async function login({ db, clock, config }: AuthDeps, input: LoginInput) {
  const user = await findUserByEmail(db, input.email);
  if (!user) throw new Error('User not found');
  const accessToken = await issueAccessToken({ userId: user.id, role: user.role }, config.JWT_SECRET, clock);
  return { accessToken, user };
}
