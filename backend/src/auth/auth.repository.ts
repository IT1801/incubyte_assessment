import { and, eq, isNull, sql } from 'drizzle-orm';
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

export async function upsertAdmin(db: Db, newAdmin: NewUser): Promise<void> {
  const email = sql.identifier(users.email.name);
  const passwordHash = sql.identifier(users.passwordHash.name);
  const role = sql.identifier(users.role.name);
  const id = sql.identifier(users.id.name);
  const revokedAt = sql.identifier(refreshTokens.revokedAt.name);
  await db.execute(sql`
    with admin as (
      insert into ${users} (${sql.identifier(users.name.name)}, ${email}, ${passwordHash}, ${role})
      values (${newAdmin.name}, ${newAdmin.email}, ${newAdmin.passwordHash}, 'admin')
      on conflict (lower(${email})) do update set ${role} = 'admin', ${passwordHash} = excluded.${passwordHash}
      returning ${id}
    )
    update ${refreshTokens} set ${revokedAt} = now()
    where ${sql.identifier(refreshTokens.userId.name)} = (select ${id} from admin)
      and ${revokedAt} is null
  `);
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

export async function findRefreshTokenWithUser(db: Db, tokenHash: string) {
  const [found] = await db
    .select({
      id: refreshTokens.id,
      expiresAt: refreshTokens.expiresAt,
      rotatedAt: refreshTokens.rotatedAt,
      revokedAt: refreshTokens.revokedAt,
      user: { id: users.id, name: users.name, email: users.email, role: users.role },
    })
    .from(refreshTokens)
    .innerJoin(users, eq(refreshTokens.userId, users.id))
    .where(eq(refreshTokens.tokenHash, tokenHash));
  return found;
}

export async function markRefreshTokenRotated(db: Db, id: string, rotatedAt: Date): Promise<boolean> {
  const rotated = await db
    .update(refreshTokens)
    .set({ rotatedAt })
    .where(and(eq(refreshTokens.id, id), isNull(refreshTokens.rotatedAt), isNull(refreshTokens.revokedAt)))
    .returning({ id: refreshTokens.id });
  return rotated.length > 0;
}

export async function revokeRefreshToken(db: Db, tokenHash: string, revokedAt: Date): Promise<void> {
  await db
    .update(refreshTokens)
    .set({ revokedAt })
    .where(and(eq(refreshTokens.tokenHash, tokenHash), isNull(refreshTokens.revokedAt)));
}

export async function revokeAllRefreshTokensForUser(db: Db, userId: string, revokedAt: Date): Promise<void> {
  await db
    .update(refreshTokens)
    .set({ revokedAt })
    .where(and(eq(refreshTokens.userId, userId), isNull(refreshTokens.revokedAt)));
}

function emailTaken(): ConflictError {
  return new ConflictError('EMAIL_TAKEN', 'Email already registered', { email: 'Email already registered' });
}

function violatesConstraint(error: unknown, constraint: string): boolean {
  const cause = error instanceof Error && error.cause ? error.cause : error;
  return typeof cause === 'object' && cause !== null && 'constraint' in cause && cause.constraint === constraint;
}
