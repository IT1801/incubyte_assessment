import type { Config } from '../config.js';
import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import { issueAccessToken } from './access-tokens.js';
import { invalidCredentials, sessionExpired } from './auth-errors.js';
import {
  findRefreshTokenWithUser,
  findUserByEmail,
  insertRefreshToken,
  insertUser,
  markRefreshTokenRotated,
  revokeAllRefreshTokensForUser,
  revokeRefreshToken,
} from './auth.repository.js';
import { DUMMY_PASSWORD_HASH, hashPassword, verifyPassword } from './passwords.js';
import { generateRefreshToken, hashRefreshToken, refreshTokenExpiry } from './refresh-tokens.js';

export type AuthDeps = { db: Db; clock: Clock; config: Config };

type RegisterInput = { name: string; email: string; password: string };
type LoginInput = { email: string; password: string };
type SessionUser = { id: string; role: string };

export async function register(deps: AuthDeps, input: RegisterInput) {
  const user = await insertUser(deps.db, {
    name: input.name,
    email: input.email,
    passwordHash: await hashPassword(input.password),
  });
  const { accessToken, refreshToken } = await issueSessionTokens(deps, user);
  return { accessToken, user, refreshToken };
}

export async function login(deps: AuthDeps, input: LoginInput) {
  const found = await findUserByEmail(deps.db, input.email);
  const passwordMatches = await verifyPassword(found?.passwordHash ?? DUMMY_PASSWORD_HASH, input.password);
  if (!found || !passwordMatches) throw invalidCredentials();
  const user = { id: found.id, name: found.name, email: found.email, role: found.role };
  const { accessToken, refreshToken } = await issueSessionTokens(deps, user);
  return { accessToken, user, refreshToken };
}

export async function refresh(deps: AuthDeps, token: unknown) {
  if (typeof token !== 'string' || !token) throw sessionExpired();
  const tokenHash = hashRefreshToken(token);
  const found = await findRefreshTokenWithUser(deps.db, tokenHash);
  const now = deps.clock.now();
  if (!found || found.expiresAt <= now || found.revokedAt) throw sessionExpired();
  if (found.rotatedAt) return rejectReuse(deps, found.user.id);
  if (!(await markRefreshTokenRotated(deps.db, found.id, now))) return rejectLostRotation(deps, tokenHash);
  const { accessToken, refreshToken } = await issueSessionTokens(deps, found.user);
  return { accessToken, user: found.user, refreshToken };
}

export async function logout(deps: AuthDeps, token: unknown): Promise<void> {
  if (typeof token !== 'string') return;
  await revokeRefreshToken(deps.db, hashRefreshToken(token), deps.clock.now());
}

async function rejectLostRotation(deps: AuthDeps, tokenHash: string): Promise<never> {
  const current = await findRefreshTokenWithUser(deps.db, tokenHash);
  if (current?.rotatedAt) return rejectReuse(deps, current.user.id);
  throw sessionExpired();
}

async function rejectReuse({ db, clock }: AuthDeps, userId: string): Promise<never> {
  await revokeAllRefreshTokensForUser(db, userId, clock.now());
  throw sessionExpired();
}

async function issueSessionTokens({ db, clock, config }: AuthDeps, user: SessionUser) {
  const accessToken = await issueAccessToken({ userId: user.id, role: user.role }, config.JWT_SECRET, clock);
  const refreshToken = { token: generateRefreshToken(), expiresAt: refreshTokenExpiry(clock.now()) };
  await insertRefreshToken(db, {
    userId: user.id,
    tokenHash: hashRefreshToken(refreshToken.token),
    expiresAt: refreshToken.expiresAt,
  });
  return { accessToken, refreshToken };
}
