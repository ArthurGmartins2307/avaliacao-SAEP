import crypto from 'node:crypto';

const EPHEMERAL_ENCRYPTION_KEY = crypto.randomBytes(32);
const EPHEMERAL_HMAC_SECRET = crypto.randomBytes(32);

export function isEncryptionKeyConfigured(): boolean {
  return Boolean(process.env.CPF_ENCRYPTION_KEY && process.env.CPF_ENCRYPTION_KEY.trim().length > 0);
}

function getEncryptionKey(): Buffer {
  const raw = process.env.CPF_ENCRYPTION_KEY?.trim();
  if (raw && raw.length > 0) {
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
      return Buffer.from(raw, 'hex');
    }
    return crypto.createHash('sha256').update(raw, 'utf8').digest();
  }
  return EPHEMERAL_ENCRYPTION_KEY;
}

export function getEncryptionKeyFingerprint(): string {
  return crypto.createHash('sha256').update(getEncryptionKey()).digest('hex').slice(0, 12);
}

export function encryptCpf(cpfPlain: string): string {
  const digits = cpfPlain.replace(/\D/g, '');
  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12); // 96-bit GCM nonce
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(digits, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

export function decryptCpf(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw new Error('Formato de CPF criptografado inválido.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, 'base64');
  const authTag = Buffer.from(tagB64, 'base64');
  const ciphertext = Buffer.from(dataB64, 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

export function hashCpfForIndex(cpfPlain: string): string {
  const digits = cpfPlain.replace(/\D/g, '');
  const hmacSecret = process.env.CPF_ENCRYPTION_KEY?.trim() || 'verdevida-cpf-index-salt';
  return crypto.createHmac('sha256', hmacSecret).update(digits).digest('hex');
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || storedHash === 'UNCLAIMED') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

export function generateSessionToken(): string {
  const raw = crypto.randomBytes(32).toString('hex');
  const secret = process.env.SESSION_SECRET?.trim() || EPHEMERAL_HMAC_SECRET;
  const sig = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  return `${raw}.${sig}`;
}

export function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token, 'utf8').digest('hex');
}
