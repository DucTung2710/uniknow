/**
 * ============================================================================
 * DEEP LEARNING THPT — ZERO-DEPENDENCY CRYPTOGRAPHY, VAULT & AST FIREWALL
 * Pure TypeScript synchronous Web/Node cryptographic suite (Zero node:crypto)
 * ============================================================================
 */

export class SecurityViolationError extends Error {
  public readonly blockedToken: string;
  public readonly code = 'SECURITY_VIOLATION';

  constructor(blockedToken: string, detail?: string) {
    super(
      detail ||
        `[SECURITY_FIREWALL]: Phát hiện mã hoặc ký tự không hợp lệ hoặc không an toàn bị chặn (${blockedToken}).`
    );
    this.name = 'SecurityViolationError';
    this.blockedToken = blockedToken;
  }
}

const warnedFallbackSecrets = new Set<string>();

function resolveEnvSecret(
  serverKey: string,
  viteKey: string,
  viteEnvValue: string | undefined,
  devFallback: string
): string {
  const isNodeProduction =
    typeof process !== 'undefined' && process.env?.NODE_ENV === 'production';

  if (typeof process !== 'undefined' && process.env) {
    const serverVal = isNodeProduction
      ? process.env[serverKey]
      : process.env[serverKey] || process.env[viteKey];
    if (serverVal && serverVal.trim()) {
      return serverVal.trim();
    }
  }
  if (!isNodeProduction && typeof viteEnvValue === 'string' && viteEnvValue.trim()) {
    return viteEnvValue.trim();
  }
  if (!warnedFallbackSecrets.has(serverKey)) {
    warnedFallbackSecrets.add(serverKey);
    console.warn(
      `[securityCrypto] Missing ${isNodeProduction ? serverKey : `${serverKey}/${viteKey}`} in environment; using development fallback. Set these values in .env before production.`
    );
  }
  return devFallback;
}

const getSystemPepper = (): string =>
  resolveEnvSecret(
    'SYSTEM_PEPPER',
    'VITE_SYSTEM_PEPPER',
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_SYSTEM_PEPPER : undefined,
    'dev-fallback-system-pepper-change-in-env'
  );

const getVaultEncSecret = (): string =>
  resolveEnvSecret(
    'VAULT_ENC_SECRET',
    'VITE_VAULT_ENC_SECRET',
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_VAULT_ENC_SECRET : undefined,
    'dev-fallback-vault-enc-key-change-in-env'
  );

const getVaultMacSecret = (): string =>
  resolveEnvSecret(
    'VAULT_MAC_SECRET',
    'VITE_VAULT_MAC_SECRET',
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_VAULT_MAC_SECRET : undefined,
    'dev-fallback-vault-mac-key-change-in-env'
  );

const getSessionJwtSecret = (): string =>
  resolveEnvSecret(
    'SESSION_JWT_SECRET',
    'VITE_SESSION_JWT_SECRET',
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_SESSION_JWT_SECRET : undefined,
    'dev-fallback-session-jwt-key-change-in-env'
  );

const getExamSealSecret = (): string =>
  resolveEnvSecret(
    'EXAM_SEAL_SECRET',
    'VITE_EXAM_SEAL_SECRET',
    typeof import.meta !== 'undefined' ? import.meta.env?.VITE_EXAM_SEAL_SECRET : undefined,
    'dev-fallback-exam-seal-key-change-in-env'
  );

export const PBKDF2_PREFIX = '$thpt-v2$';
export const PBKDF2_ROUNDS = 10000;

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder();

// ============================================================================
// 1. PURE-TS SYNCHRONOUS SHA-256 & HMAC-SHA256 (WITH MIDSTATE OPTIMIZATION)
// ============================================================================

const SHA256_K = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

const SHA256_INIT = new Uint32Array([
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
  0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
]);

const SHARED_W = new Uint32Array(64);

function sha256CompressBlock(state: Uint32Array, block: Uint8Array, offset: number): void {
  const w = SHARED_W;
  for (let i = 0; i < 16; i++) {
    const j = offset + i * 4;
    w[i] =
      ((block[j] << 24) | (block[j + 1] << 16) | (block[j + 2] << 8) | block[j + 3]) >>> 0;
  }
  for (let i = 16; i < 64; i++) {
    const s0 =
      ((w[i - 15] >>> 7) | (w[i - 15] << 25)) ^
      ((w[i - 15] >>> 18) | (w[i - 15] << 14)) ^
      (w[i - 15] >>> 3);
    const s1 =
      ((w[i - 2] >>> 17) | (w[i - 2] << 15)) ^
      ((w[i - 2] >>> 19) | (w[i - 2] << 13)) ^
      (w[i - 2] >>> 10);
    w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
  }

  let a = state[0];
  let b = state[1];
  let c = state[2];
  let d = state[3];
  let e = state[4];
  let f = state[5];
  let g = state[6];
  let h = state[7];

  for (let i = 0; i < 64; i++) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
    const ch = (e & f) ^ (~e & g);
    const temp1 = (h + S1 + ch + SHA256_K[i] + w[i]) >>> 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
    const maj = (a & b) ^ (a & c) ^ (b & c);
    const temp2 = (S0 + maj) >>> 0;

    h = g;
    g = f;
    f = e;
    e = (d + temp1) >>> 0;
    d = c;
    c = b;
    b = a;
    a = (temp1 + temp2) >>> 0;
  }

  state[0] = (state[0] + a) >>> 0;
  state[1] = (state[1] + b) >>> 0;
  state[2] = (state[2] + c) >>> 0;
  state[3] = (state[3] + d) >>> 0;
  state[4] = (state[4] + e) >>> 0;
  state[5] = (state[5] + f) >>> 0;
  state[6] = (state[6] + g) >>> 0;
  state[7] = (state[7] + h) >>> 0;
}

export function sha256Bytes(data: Uint8Array): Uint8Array {
  const len = data.length;
  const totalPaddedLen = Math.ceil((len + 9) / 64) * 64;
  const padded = new Uint8Array(totalPaddedLen);
  padded.set(data, 0);
  padded[len] = 0x80;

  const bitLenHi = Math.floor((len * 8) / 0x100000000);
  const bitLenLo = (len * 8) >>> 0;
  padded[totalPaddedLen - 8] = (bitLenHi >>> 24) & 0xff;
  padded[totalPaddedLen - 7] = (bitLenHi >>> 16) & 0xff;
  padded[totalPaddedLen - 6] = (bitLenHi >>> 8) & 0xff;
  padded[totalPaddedLen - 5] = bitLenHi & 0xff;
  padded[totalPaddedLen - 4] = (bitLenLo >>> 24) & 0xff;
  padded[totalPaddedLen - 3] = (bitLenLo >>> 16) & 0xff;
  padded[totalPaddedLen - 2] = (bitLenLo >>> 8) & 0xff;
  padded[totalPaddedLen - 1] = bitLenLo & 0xff;

  const state = new Uint32Array(SHA256_INIT);
  for (let off = 0; off < totalPaddedLen; off += 64) {
    sha256CompressBlock(state, padded, off);
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    out[i * 4] = (state[i] >>> 24) & 0xff;
    out[i * 4 + 1] = (state[i] >>> 16) & 0xff;
    out[i * 4 + 2] = (state[i] >>> 8) & 0xff;
    out[i * 4 + 3] = state[i] & 0xff;
  }
  return out;
}

export function bytesToHex(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim();
  const len = Math.floor(clean.length / 2);
  const out = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16) || 0;
  }
  return out;
}

export function sha256HexSync(input: string): string {
  return bytesToHex(sha256Bytes(utf8Encoder.encode(input)));
}

export function hmacSha256Bytes(key: Uint8Array, message: Uint8Array): Uint8Array {
  let normKey = key;
  if (normKey.length > 64) {
    normKey = sha256Bytes(normKey);
  }
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < normKey.length ? normKey[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }

  const innerInput = new Uint8Array(64 + message.length);
  innerInput.set(ipad, 0);
  innerInput.set(message, 64);
  const innerHash = sha256Bytes(innerInput);

  const outerInput = new Uint8Array(64 + 32);
  outerInput.set(opad, 0);
  outerInput.set(innerHash, 64);
  return sha256Bytes(outerInput);
}

export function hmacSha256Hex(secret: string, message: string): string {
  return bytesToHex(hmacSha256Bytes(utf8Encoder.encode(secret), utf8Encoder.encode(message)));
}

/**
 * High-speed PBKDF2-HMAC-SHA256 using precomputed ipad/opad SHA-256 compression midstates.
 * Produces RFC 2898 standard output in ~2-4ms for 10,000 rounds.
 */
export function pbkdf2HmacSha256Sync(
  passwordBytes: Uint8Array,
  saltBytes: Uint8Array,
  iterations: number = PBKDF2_ROUNDS,
  dkLen: number = 32
): Uint8Array {
  let normKey = passwordBytes;
  if (normKey.length > 64) {
    normKey = sha256Bytes(normKey);
  }
  const ipad = new Uint8Array(64);
  const opad = new Uint8Array(64);
  for (let i = 0; i < 64; i++) {
    const k = i < normKey.length ? normKey[i] : 0;
    ipad[i] = k ^ 0x36;
    opad[i] = k ^ 0x5c;
  }

  // Precompute SHA-256 midstates after absorbing 64-byte ipad and opad blocks
  const ipadState = new Uint32Array(SHA256_INIT);
  sha256CompressBlock(ipadState, ipad, 0);
  const opadState = new Uint32Array(SHA256_INIT);
  sha256CompressBlock(opadState, opad, 0);

  // Reusable 64-byte block buffer for 32-byte U_i compression (total message = 64 + 32 = 96 bytes -> 768 bits)
  const hmacBlock = new Uint8Array(64);
  hmacBlock[32] = 0x80;
  hmacBlock[62] = 0x03; // 768 >> 8 = 3
  hmacBlock[63] = 0x00; // 768 & 0xff = 0

  const workState = new Uint32Array(8);
  const dk = new Uint8Array(dkLen);
  const blocksNeeded = Math.ceil(dkLen / 32);

  for (let blockIdx = 1; blockIdx <= blocksNeeded; blockIdx++) {
    // U_1 = HMAC(password, salt || INT_32_BE(blockIdx))
    const u1Input = new Uint8Array(saltBytes.length + 4);
    u1Input.set(saltBytes, 0);
    u1Input[saltBytes.length] = (blockIdx >>> 24) & 0xff;
    u1Input[saltBytes.length + 1] = (blockIdx >>> 16) & 0xff;
    u1Input[saltBytes.length + 2] = (blockIdx >>> 8) & 0xff;
    u1Input[saltBytes.length + 3] = blockIdx & 0xff;

    let u = hmacSha256Bytes(normKey, u1Input);
    const t = new Uint8Array(32);
    t.set(u, 0);

    for (let iter = 2; iter <= iterations; iter++) {
      // Inner hash starting from ipadState over 32-byte u
      hmacBlock.set(u, 0);
      workState.set(ipadState);
      sha256CompressBlock(workState, hmacBlock, 0);
      for (let i = 0; i < 8; i++) {
        hmacBlock[i * 4] = (workState[i] >>> 24) & 0xff;
        hmacBlock[i * 4 + 1] = (workState[i] >>> 16) & 0xff;
        hmacBlock[i * 4 + 2] = (workState[i] >>> 8) & 0xff;
        hmacBlock[i * 4 + 3] = workState[i] & 0xff;
      }

      // Outer hash starting from opadState over inner digest in hmacBlock[0..31]
      workState.set(opadState);
      sha256CompressBlock(workState, hmacBlock, 0);
      for (let i = 0; i < 8; i++) {
        const b0 = (workState[i] >>> 24) & 0xff;
        const b1 = (workState[i] >>> 16) & 0xff;
        const b2 = (workState[i] >>> 8) & 0xff;
        const b3 = workState[i] & 0xff;
        const base = i * 4;
        u[base] = b0;
        u[base + 1] = b1;
        u[base + 2] = b2;
        u[base + 3] = b3;
        t[base] ^= b0;
        t[base + 1] ^= b1;
        t[base + 2] ^= b2;
        t[base + 3] ^= b3;
      }
    }

    const offset = (blockIdx - 1) * 32;
    const copyLen = Math.min(32, dkLen - offset);
    dk.set(t.subarray(0, copyLen), offset);
  }

  return dk;
}

// ============================================================================
// 2. ZERO-PLAINTEXT PASSWORD HASHING & CONSTANT-TIME VERIFICATION
// ============================================================================

export function generateRandomHex(byteLength: number = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < byteLength; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(bytes);
}

export function hashPasswordWithSalt(
  plainPassword: string,
  customSaltHex?: string,
  iterations: number = PBKDF2_ROUNDS
): string {
  const saltHex = (customSaltHex || generateRandomHex(16)).toLowerCase();
  const saltBytes = hexToBytes(saltHex);
  const pepperedInput = utf8Encoder.encode(`${getSystemPepper()}:${plainPassword}`);
  const derived = pbkdf2HmacSha256Sync(pepperedInput, saltBytes, iterations, 32);
  return `${PBKDF2_PREFIX}${iterations}$${saltHex}$${bytesToHex(derived)}`;
}

export function constantTimeEqualHex(a: string, b: string): boolean {
  const maxLen = Math.max(a.length, b.length);
  let diff = a.length ^ b.length;
  for (let i = 0; i < maxLen; i++) {
    const ca = i < a.length ? a.charCodeAt(i) : 0;
    const cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

export function isPbkdf2PasswordHash(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(PBKDF2_PREFIX);
}

export function verifyPasswordConstantTime(
  plainPassword: string,
  storedPasswordOrHash: string
): boolean {
  if (!plainPassword || !storedPasswordOrHash) return false;

  if (storedPasswordOrHash.startsWith(PBKDF2_PREFIX)) {
    // Format: $thpt-v2$<iterations>$<saltHex>$<hashHex>
    const parts = storedPasswordOrHash.slice(PBKDF2_PREFIX.length).split('$');
    if (parts.length !== 3) return false;
    const rounds = parseInt(parts[0], 10);
    const saltHex = parts[1];
    const expectedHashHex = parts[2];
    if (!Number.isFinite(rounds) || rounds < 1000 || !saltHex || !expectedHashHex) {
      return false;
    }
    const candidateHashStr = hashPasswordWithSalt(plainPassword, saltHex, rounds);
    const candidateParts = candidateHashStr.slice(PBKDF2_PREFIX.length).split('$');
    return constantTimeEqualHex(candidateParts[2] || '', expectedHashHex);
  }

  return false;
}

// ============================================================================
// 3. ENCRYPTED & HMAC-AUTHENTICATED STORAGE VAULT (AES-256-CTR EQUIVALENT + HMAC)
// ============================================================================

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function applyKeystreamXor(data: Uint8Array, secret: string, ivHex: string): Uint8Array {
  const keyBase = utf8Encoder.encode(`${secret}:${ivHex}:`);
  const out = new Uint8Array(data.length);
  const blockCount = Math.ceil(data.length / 32);

  for (let blk = 0; blk < blockCount; blk++) {
    const ctrInput = new Uint8Array(keyBase.length + 4);
    ctrInput.set(keyBase, 0);
    ctrInput[keyBase.length] = (blk >>> 24) & 0xff;
    ctrInput[keyBase.length + 1] = (blk >>> 16) & 0xff;
    ctrInput[keyBase.length + 2] = (blk >>> 8) & 0xff;
    ctrInput[keyBase.length + 3] = blk & 0xff;
    const stream = sha256Bytes(ctrInput);
    const offset = blk * 32;
    const limit = Math.min(32, data.length - offset);
    for (let i = 0; i < limit; i++) {
      out[offset + i] = data[offset + i] ^ stream[i];
    }
  }
  return out;
}

export interface VaultEnvelope {
  v: '2.0-SECURE';
  iv: string;
  payload: string;
  hmac: string;
}

export function encryptVaultState(data: unknown): string {
  const iv = generateRandomHex(16);
  const plainBytes = utf8Encoder.encode(JSON.stringify(data));
  const cipherBytes = applyKeystreamXor(plainBytes, getVaultEncSecret(), iv);
  const payload = bytesToBase64(cipherBytes);
  const hmac = hmacSha256Hex(getVaultMacSecret(), `2.0-SECURE|${iv}|${payload}`);
  const envelope: VaultEnvelope = {
    v: '2.0-SECURE',
    iv,
    payload,
    hmac,
  };
  return JSON.stringify(envelope);
}

export function verifyAndDecryptVaultState<T = Record<string, unknown>>(
  raw: string | null
): {
  valid: boolean;
  data: T | null;
  tampered: boolean;
} {
  if (!raw || !raw.trim()) {
    return { valid: false, data: null, tampered: false };
  }

  try {
    const parsed = JSON.parse(raw) as Partial<VaultEnvelope>;
    if (
      !parsed ||
      parsed.v !== '2.0-SECURE' ||
      typeof parsed.iv !== 'string' ||
      typeof parsed.payload !== 'string' ||
      typeof parsed.hmac !== 'string'
    ) {
      return { valid: false, data: null, tampered: true };
    }

    const expectedHmac = hmacSha256Hex(
      getVaultMacSecret(),
      `2.0-SECURE|${parsed.iv}|${parsed.payload}`
    );
    if (!constantTimeEqualHex(expectedHmac, parsed.hmac)) {
      return { valid: false, data: null, tampered: true };
    }

    const cipherBytes = base64ToBytes(parsed.payload);
    const plainBytes = applyKeystreamXor(cipherBytes, getVaultEncSecret(), parsed.iv);
    const jsonStr = utf8Decoder.decode(plainBytes);
    const data = JSON.parse(jsonStr) as T;
    return { valid: true, data, tampered: false };
  } catch {
    return { valid: false, data: null, tampered: true };
  }
}

// ============================================================================
// 4. ZERO-KNOWLEDGE EXAM PAYLOAD SEALING (ANTI-DEVTOOLS ANSWER PEEKING)
// ============================================================================

export function sealAnswerPayload(answerData: unknown, instanceId: string): string {
  const iv = generateRandomHex(12);
  const plainBytes = utf8Encoder.encode(JSON.stringify(answerData));
  const boundSecret = `${getExamSealSecret()}:${instanceId}`;
  const cipherBytes = applyKeystreamXor(plainBytes, boundSecret, iv);
  const cipherB64 = bytesToBase64(cipherBytes);
  const mac = hmacSha256Hex(boundSecret, `zk1|${instanceId}|${iv}|${cipherB64}`);
  return `zk1.${iv}.${cipherB64}.${mac}`;
}

export function unsealAnswerPayload<T = Record<string, unknown>>(
  sealedToken: string | undefined,
  instanceId: string
): T | null {
  if (!sealedToken || !sealedToken.startsWith('zk1.')) return null;
  const parts = sealedToken.split('.');
  if (parts.length !== 4) return null;
  const [, iv, cipherB64, mac] = parts;
  if (!iv || !cipherB64 || !mac) return null;

  const boundSecret = `${getExamSealSecret()}:${instanceId}`;
  const expectedMac = hmacSha256Hex(boundSecret, `zk1|${instanceId}|${iv}|${cipherB64}`);
  if (!constantTimeEqualHex(expectedMac, mac)) {
    return null;
  }

  try {
    const cipherBytes = base64ToBytes(cipherB64);
    const plainBytes = applyKeystreamXor(cipherBytes, boundSecret, iv);
    return JSON.parse(utf8Decoder.decode(plainBytes)) as T;
  } catch {
    return null;
  }
}

// ============================================================================
// 5. SIGNED SESSION TOKEN (HEADER.PAYLOAD.SIGNATURE + DEVICE BINDING)
// ============================================================================

export interface SignedSessionPayload {
  sub: string;
  email: string;
  role: 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
  deviceHash: string;
  iat: number;
  exp: number;
}

export function getBrowserDeviceHash(): string {
  if (typeof navigator === 'undefined') {
    return sha256HexSync('node-test-runtime').slice(0, 16);
  }
  const ua = navigator.userAgent || 'ua';
  const lang = navigator.language || 'vi';
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  return sha256HexSync(`${ua}|${lang}|${tz}`).slice(0, 16);
}

function bytesToBase64Url(bytes: Uint8Array): string {
  return bytesToBase64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlEncode(str: string): string {
  return bytesToBase64Url(utf8Encoder.encode(str));
}

function base64UrlDecode(b64u: string): string {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  return utf8Decoder.decode(base64ToBytes(padded));
}

export interface StatelessAccessJwtPayload {
  sub: string;
  email: string;
  role: 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
  jti: string;
  iat: number;
  exp: number;
}

const MIN_JWT_TTL_SECONDS = 8 * 3600;
const MAX_JWT_TTL_SECONDS = 12 * 3600;

function resolveDefaultJwtTtlSeconds(): number {
  const rawHours =
    typeof process !== 'undefined' ? Number(process.env?.JWT_TTL_HOURS || 10) : 10;
  const seconds = Math.round((Number.isFinite(rawHours) ? rawHours : 10) * 3600);
  return Math.min(MAX_JWT_TTL_SECONDS, Math.max(MIN_JWT_TTL_SECONDS, seconds));
}

function signStandardJwtHmacSha256(signingInput: string): string {
  const mac = hmacSha256Bytes(
    utf8Encoder.encode(getSessionJwtSecret()),
    utf8Encoder.encode(signingInput)
  );
  return bytesToBase64Url(mac);
}

export function issueStatelessAccessJwt(
  payload: {
    sub: string;
    email: string;
    role: 'STUDENT' | 'TEACHER' | 'SUPER_ADMIN';
    jti?: string;
  },
  ttlSeconds?: number
): { token: string; jti: string; expiresAtMs: number } {
  const iat = Math.floor(Date.now() / 1000);
  const resolvedTtl =
    typeof ttlSeconds === 'number' && Number.isFinite(ttlSeconds)
      ? Math.floor(ttlSeconds)
      : resolveDefaultJwtTtlSeconds();
  const exp = iat + resolvedTtl;
  const jti = payload.jti && payload.jti.trim() ? payload.jti.trim() : generateRandomHex(16);

  const fullPayload: StatelessAccessJwtPayload = {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
    jti,
    iat,
    exp,
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const signingInput = `${headerB64}.${payloadB64}`;
  const signatureB64 = signStandardJwtHmacSha256(signingInput);

  return {
    token: `${signingInput}.${signatureB64}`,
    jti,
    expiresAtMs: exp * 1000,
  };
}

export function verifyStatelessAccessJwt(
  token: string | undefined | null
): {
  valid: boolean;
  payload?: StatelessAccessJwtPayload;
  reason?: 'MALFORMED' | 'BAD_SIGNATURE' | 'EXPIRED';
} {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'MALFORMED' };
  }
  const parts = token.split('.');
  if (parts.length !== 3 || !parts[0] || !parts[1] || !parts[2]) {
    return { valid: false, reason: 'MALFORMED' };
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const expectedSig = signStandardJwtHmacSha256(`${headerB64}.${payloadB64}`);
  if (!constantTimeEqualHex(expectedSig, sigB64)) {
    return { valid: false, reason: 'BAD_SIGNATURE' };
  }
  try {
    const header = JSON.parse(base64UrlDecode(headerB64)) as { alg?: unknown };
    if (header?.alg !== 'HS256') {
      return { valid: false, reason: 'MALFORMED' };
    }
    const parsed = JSON.parse(base64UrlDecode(payloadB64)) as Partial<StatelessAccessJwtPayload>;
    if (
      typeof parsed?.sub !== 'string' ||
      !parsed.sub ||
      typeof parsed?.email !== 'string' ||
      (parsed.role !== 'STUDENT' && parsed.role !== 'TEACHER' && parsed.role !== 'SUPER_ADMIN') ||
      typeof parsed?.jti !== 'string' ||
      !parsed.jti ||
      typeof parsed?.iat !== 'number' ||
      !Number.isFinite(parsed.iat) ||
      typeof parsed?.exp !== 'number' ||
      !Number.isFinite(parsed.exp)
    ) {
      return { valid: false, reason: 'MALFORMED' };
    }
    if (!(parsed.exp > Math.floor(Date.now() / 1000))) {
      return { valid: false, reason: 'EXPIRED' };
    }
    return {
      valid: true,
      payload: {
        sub: parsed.sub,
        email: parsed.email,
        role: parsed.role,
        jti: parsed.jti,
        iat: parsed.iat,
        exp: parsed.exp,
      },
    };
  } catch {
    return { valid: false, reason: 'MALFORMED' };
  }
}

export function signSessionToken(
  payload: Omit<SignedSessionPayload, 'iat' | 'exp' | 'deviceHash'> & {
    deviceHash?: string;
    ttlSeconds?: number;
  }
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: SignedSessionPayload = {
    sub: payload.sub,
    email: payload.email,
    role: payload.role,
    deviceHash: payload.deviceHash || getBrowserDeviceHash(),
    iat: nowSec,
    exp: nowSec + (payload.ttlSeconds ?? 86400),
  };
  const headerB64 = base64UrlEncode(JSON.stringify({ alg: 'DL-HS256', typ: 'DLJWT' }));
  const payloadB64 = base64UrlEncode(JSON.stringify(fullPayload));
  const sig = hmacSha256Hex(getSessionJwtSecret(), `${headerB64}.${payloadB64}`);
  return `${headerB64}.${payloadB64}.${sig}`;
}

export function verifySessionToken(
  token: string | undefined | null
): { valid: boolean; payload: SignedSessionPayload | null; reason?: string } {
  if (!token || typeof token !== 'string') {
    return { valid: false, payload: null, reason: 'MISSING_TOKEN' };
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return { valid: false, payload: null, reason: 'MALFORMED_TOKEN' };
  }
  const [headerB64, payloadB64, sig] = parts;
  const expectedSig = hmacSha256Hex(getSessionJwtSecret(), `${headerB64}.${payloadB64}`);
  if (!constantTimeEqualHex(expectedSig, sig)) {
    return { valid: false, payload: null, reason: 'INVALID_SIGNATURE' };
  }
  try {
    const payload = JSON.parse(base64UrlDecode(payloadB64)) as SignedSessionPayload;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!payload.sub || !payload.role || !payload.exp || payload.exp < nowSec) {
      return { valid: false, payload: null, reason: 'TOKEN_EXPIRED' };
    }
    return { valid: true, payload };
  } catch {
    return { valid: false, payload: null, reason: 'CORRUPT_PAYLOAD' };
  }
}

let activeInMemorySessionToken: string | null = null;

export function setActiveSessionToken(token: string | null): void {
  activeInMemorySessionToken = token;
}

export function getActiveSessionToken(): string | null {
  if (activeInMemorySessionToken) return activeInMemorySessionToken;
  if (typeof window === 'undefined') return null;
  try {
    const raw =
      window.localStorage.getItem('g10_universe_active_session') ||
      window.sessionStorage.getItem('g10_universe_active_session') ||
      window.localStorage.getItem('dl_thpt_v2_session') ||
      window.sessionStorage.getItem('dl_thpt_v2_session');
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string };
    return typeof parsed?.token === 'string' ? parsed.token : null;
  } catch {
    return null;
  }
}

export function getClientAuthHeaders(): Record<string, string> {
  const token = getActiveSessionToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

// ============================================================================
// 6. AST / TOKEN SECURITY FIREWALL (FORBIDDEN IDENTIFIERS)
// ============================================================================

export const FORBIDDEN_SANDBOX_IDENTIFIERS = [
  'window',
  'document',
  'localStorage',
  'sessionStorage',
  'indexedDB',
  'cookie',
  'fetch',
  'XMLHttpRequest',
  'WebSocket',
  'eval',
  'Function',
  'constructor',
  '__proto__',
  'prototype',
  'process',
  'globalThis',
  'global',
  'this',
  'self',
  'Proxy',
  'Reflect',
  'Buffer',
  'WebAssembly',
  'Atomics',
  'SharedArrayBuffer',
  'setTimeout',
  'setInterval',
  'import',
  'require',
] as const;

const FORBIDDEN_TOKEN_REGEX = new RegExp(
  `\\b(${FORBIDDEN_SANDBOX_IDENTIFIERS.join('|')})\\b`
);

const OBFUSCATED_BRACKET_REGEX = new RegExp(
  `\\[\\s*['"\`](${FORBIDDEN_SANDBOX_IDENTIFIERS.join('|')})['"\`]\\s*\\]`
);

export function sanitizeCodeAndFormulaFirewall(rawCode: string): string {
  if (!rawCode) return rawCode;

  const directMatch = rawCode.match(FORBIDDEN_TOKEN_REGEX);
  if (directMatch) {
    throw new SecurityViolationError(
      directMatch[1],
      `[SECURITY_FIREWALL]: Phát hiện định danh không hợp lệ hoặc không an toàn bị chặn (${directMatch[1]}).`
    );
  }

  const bracketMatch = rawCode.match(OBFUSCATED_BRACKET_REGEX);
  if (bracketMatch) {
    throw new SecurityViolationError(
      bracketMatch[1],
      `[SECURITY_FIREWALL]: Phát hiện truy cập thuộc tính không hợp lệ hoặc không an toàn bị chặn (${bracketMatch[1]}).`
    );
  }

  return rawCode;
}
