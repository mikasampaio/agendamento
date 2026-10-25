import { scrypt, timingSafeEqual } from 'node:crypto';
import * as argon2 from 'argon2';

// Explicit policy; salt and PHC encoding are managed by the library.
const options = { type: argon2.argon2id, memoryCost: 65536, timeCost: 3, parallelism: 4 } as const;
export const hashPassword = (password: string) => argon2.hash(password, options);
export const needsPasswordRehash = (encoded: string) =>
  !encoded.startsWith('$argon2id$') || argon2.needsRehash(encoded, options);

export async function verifyPassword(password: string, encoded: string) {
  if (encoded.startsWith('scrypt-v1$')) return verifyLegacyPassword(password, encoded);
  if (!encoded.startsWith('$argon2id$')) return false;
  try {
    return await argon2.verify(encoded, password);
  } catch {
    return false;
  }
}

// Read-only compatibility for accounts created before Argon2id.
function derive(password: string, salt: string): Promise<Buffer> {
  return new Promise((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }, (error, key) =>
      error ? reject(error) : resolve(key),
    ),
  );
}
async function verifyLegacyPassword(password: string, encoded: string) {
  const [version, salt, hex, extra] = encoded.split('$');
  if (
    version !== 'scrypt-v1' ||
    !salt ||
    !/^[a-f0-9]{32}$/.test(salt) ||
    !hex ||
    !/^[a-f0-9]{128}$/.test(hex) ||
    extra !== undefined
  )
    return false;
  const expected = Buffer.from(hex, 'hex');
  const actual = await derive(password, salt);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
