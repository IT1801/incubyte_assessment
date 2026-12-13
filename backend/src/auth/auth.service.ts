import type { Config } from '../config.js';
import type { Db } from '../db/client.js';
import type { Clock } from '../shared/clock.js';
import { UnauthorizedError } from '../shared/errors.js';
import { issueAccessToken } from './access-tokens.js';
import {
  findRefreshTokenWithUser,
  findUserByEmail,
  insertRefreshToken,
  insertUser,
  markRefreshTokenRotated,
} from './auth.repository.js';
import { sessionExpired } from './authenticate.js';
import { hashPassword, verifyPassword } from './passwords.js';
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
  if (!found) throw invalidCredentials();
  const { passwordHash, ...user } = found;
  if (!(await verifyPassword(passwordHash, input.password))) throw invalidCredentials();
  const { accessToken, refreshToken } = await issueSessionTokens(deps, user);
  return { accessToken, user, refreshToken };
}

export async function refresh(deps: AuthDeps, token: string | undefined) {
  if (!token) throw sessionExpired();
  const found = await findRefreshTokenWithUser(deps.db, hashRefreshToken(token));
  const now = deps.clock.now();
  if (!found || found.expiresAt <= now) throw sessionExpired();
  if (!(await markRefreshTokenRotated(deps.db, found.id, now))) throw sessionExpired();
  const { accessToken, refreshToken } = await issueSessionTokens(deps, found.user);
  return { accessToken, user: found.user, refreshToken };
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

function invalidCredentials(): UnauthorizedError {
  return new UnauthorizedError('INVALID_CREDENTIALS', 'Invalid email or password');
}
