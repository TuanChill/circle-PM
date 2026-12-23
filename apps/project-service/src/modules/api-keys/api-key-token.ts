import { createHash, randomBytes } from 'node:crypto';

export const API_KEY_PREFIX = 'circle_';
const DISPLAY_LENGTH = API_KEY_PREFIX.length + 6;

export function hashApiKey(key: string): string {
  // The key is 256 random bits, so a fast hash is enough; there is nothing to brute-force.
  return createHash('sha256').update(key).digest('hex');
}

export function generateApiKey() {
  const key = `${API_KEY_PREFIX}${randomBytes(32).toString('base64url')}`;
  return { key, keyHash: hashApiKey(key), keyPrefix: key.slice(0, DISPLAY_LENGTH) };
}

export function readApiKey(authorization?: string): string | undefined {
  const token = /^Bearer (\S+)$/i.exec(authorization ?? '')?.[1];
  return token?.startsWith(API_KEY_PREFIX) ? token : undefined;
}
