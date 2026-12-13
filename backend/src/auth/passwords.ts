import { hash, verify } from '@node-rs/argon2';

// Verified against when the email is unknown, so that path costs the same as a wrong password and can't be told apart
// by timing. Generated once with hashPassword's default params so its cost matches real hashes.
export const DUMMY_PASSWORD_HASH =
  '$argon2id$v=19$m=19456,t=2,p=1$c4GdHmd4haAC0s1XNaCPEQ$GzY1f/KmWADOD9bUYM/NQ40lb/Kulo8DdVHGqeapauU';

export function hashPassword(password: string): Promise<string> {
  return hash(password);
}

export function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  return verify(passwordHash, password);
}
