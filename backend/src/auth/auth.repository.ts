import { sql } from 'drizzle-orm';
import type { Db } from '../db/client.js';
import { ConflictError } from '../shared/errors.js';
import { refreshTokens, users, USERS_EMAIL_UNIQUE_INDEX } from './auth.tables.js';

type NewUser = { name: string; email: string; passwordHash: string };
type NewRefreshToken = { userId: string; tokenHash: string; expiresAt: Date };

export async function insertUser(db: Db, newUser: NewUser) {
  const [user] = await db
    .insert(users)
    .values(newUser)
    .returning({ id: users.id, name: users.name, email: users.email, role: users.role })
    .catch((error: unknown) => {
      if (violatesConstraint(error, USERS_EMAIL_UNIQUE_INDEX)) throw emailTaken();
      throw error;
    });
  if (!user) throw new Error('User insert returned no row');
  return user;
}

export async function insertAdminIfAbsent(db: Db, newAdmin: NewUser): Promise<void> {
  await db
    .insert(users)
    .values({ ...newAdmin, role: 'admin' })
    .onConflictDoNothing();
}

export async function findUserByEmail(db: Db, email: string) {
  const [user] = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      passwordHash: users.passwordHash,
    })
    .from(users)
    .where(sql`lower(${users.email}) = lower(${email})`);
  return user;
}

export async function insertRefreshToken(db: Db, newToken: NewRefreshToken): Promise<void> {
  await db.insert(refreshTokens).values(newToken);
}

function emailTaken(): ConflictError {
  return new ConflictError('EMAIL_TAKEN', 'Email already registered', { email: 'Email already registered' });
}

function violatesConstraint(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  return typeof cause === 'object' && cause !== null && 'constraint' in cause && cause.constraint === constraint;
}
