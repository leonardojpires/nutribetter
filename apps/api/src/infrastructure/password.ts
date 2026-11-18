import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const derive = promisify(scrypt);

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(password, salt, 64) as Buffer;
  return `scrypt:${salt}:${hash.toString('hex')}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
  const match = stored?.match(/^scrypt:([a-f0-9]{32}):([a-f0-9]{128})$/);
  const hash = await derive(password, match?.[1] ?? '0'.repeat(32), 64) as Buffer;
  return !!match && timingSafeEqual(hash, Buffer.from(match[2], 'hex'));
}
