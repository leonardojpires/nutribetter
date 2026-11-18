import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const deriveHash = promisify(scrypt);
const hashLength = 64;
const fallbackSalt = '0'.repeat(32);

export async function hashPassword(password: string): Promise<string> {
  // Give each password its own salt and store it beside the derived hash.
  const salt = randomBytes(16).toString('hex');
  const hash = await deriveHash(password, salt, hashLength) as Buffer;
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const storedHashParts = stored?.match(/^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/);

  // Perform the expensive calculation even when the account has no password hash.
  const hash = await deriveHash(password, storedHashParts?.[1] ?? fallbackSalt, hashLength) as Buffer;
  if (!storedHashParts) return false;

  // Compare hash bytes without revealing where they first differ.
  return timingSafeEqual(hash, Buffer.from(storedHashParts[2], 'hex'));
}
