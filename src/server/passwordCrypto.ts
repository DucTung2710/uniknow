import crypto from 'node:crypto';

export const SCRYPT_PREFIX = '$scrypt-v1$';
const LEGACY_PBKDF2_PREFIX = '$thpt-v2$';

function resolveSystemPepper(): string {
  const isProd = process.env.NODE_ENV === 'production';
  const val = isProd
    ? process.env.SYSTEM_PEPPER
    : process.env.SYSTEM_PEPPER || process.env.VITE_SYSTEM_PEPPER;
  if (val && val.trim()) return val.trim();
  if (isProd) throw new Error('Missing required production secret: SYSTEM_PEPPER');
  return 'dev-fallback-system-pepper-change-in-env';
}

function scryptAsync(
  password: Buffer,
  salt: Buffer,
  keylen: number,
  options: crypto.ScryptOptions
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.scrypt(password, salt, keylen, options, (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

function pbkdf2Async(
  password: Buffer,
  salt: Buffer,
  iterations: number,
  keylen: number
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    crypto.pbkdf2(password, salt, iterations, keylen, 'sha256', (err, derivedKey) => {
      if (err) reject(err);
      else resolve(derivedKey);
    });
  });
}

export function isModernPasswordHash(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(SCRYPT_PREFIX);
}

export async function hashPasswordAsync(plainPassword: string): Promise<string> {
  const saltHex = crypto.randomBytes(16).toString('hex');
  const peppered = Buffer.from(`${resolveSystemPepper()}:${plainPassword}`, 'utf8');
  const derived = await scryptAsync(peppered, Buffer.from(saltHex, 'hex'), 32, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return `${SCRYPT_PREFIX}${saltHex}$${derived.toString('hex')}`;
}

export async function verifyPasswordAsync(
  plainPassword: string,
  storedHash: string
): Promise<{ valid: boolean; needsRehash: boolean }> {
  if (!plainPassword || !storedHash) return { valid: false, needsRehash: false };

  if (storedHash.startsWith(SCRYPT_PREFIX)) {
    const parts = storedHash.slice(SCRYPT_PREFIX.length).split('$');
    if (parts.length !== 2) return { valid: false, needsRehash: false };
    const [saltHex, expectedHex] = parts;
    if (!saltHex || !expectedHex || expectedHex.length % 2 !== 0) {
      return { valid: false, needsRehash: false };
    }
    const peppered = Buffer.from(`${resolveSystemPepper()}:${plainPassword}`, 'utf8');
    const derived = await scryptAsync(peppered, Buffer.from(saltHex, 'hex'), 32, {
      N: 16384,
      r: 8,
      p: 1,
    });
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const valid =
      derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);
    return { valid, needsRehash: false };
  }

  if (storedHash.startsWith(LEGACY_PBKDF2_PREFIX)) {
    const parts = storedHash.slice(LEGACY_PBKDF2_PREFIX.length).split('$');
    if (parts.length !== 3) return { valid: false, needsRehash: false };
    const rounds = parseInt(parts[0], 10);
    const saltHex = parts[1];
    const expectedHex = parts[2];
    if (
      !Number.isFinite(rounds) ||
      rounds < 1000 ||
      rounds > 1_000_000 ||
      !saltHex ||
      !expectedHex ||
      expectedHex.length % 2 !== 0
    ) {
      return { valid: false, needsRehash: false };
    }
    const peppered = Buffer.from(`${resolveSystemPepper()}:${plainPassword}`, 'utf8');
    const derived = await pbkdf2Async(peppered, Buffer.from(saltHex, 'hex'), rounds, 32);
    const expectedBuf = Buffer.from(expectedHex, 'hex');
    const valid =
      derived.length === expectedBuf.length && crypto.timingSafeEqual(derived, expectedBuf);
    return { valid, needsRehash: valid };
  }

  return { valid: false, needsRehash: false };
}
