import crypto from 'node:crypto';
import { BadRequestException } from '@nestjs/common';
import { getJwtSecret } from '../config/env.validation.js';

const VAULT_SALT = 'schooliq-dedicated-db-vault-v1';

function getVaultKey(): Buffer {
  const secret = (process.env.DB_VAULT_SECRET || '').trim() || getJwtSecret();
  return crypto.scryptSync(secret, VAULT_SALT, 32);
}

/**
 * Validates and normalizes a PostgreSQL / Neon connection URL.
 * Rejects non-postgres schemes and malformed URLs.
 */
export function validatePostgresUrl(rawUrl: string): string {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) {
    throw new BadRequestException('Database connection URL is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestException('Invalid database URL format.');
  }

  if (!['postgresql:', 'postgres:'].includes(parsed.protocol)) {
    throw new BadRequestException(
      'Only PostgreSQL / Neon URLs (postgresql:// or postgres://) are supported.'
    );
  }

  if (!parsed.hostname) {
    throw new BadRequestException('Database URL must include a valid hostname.');
  }

  if (process.env.NODE_ENV === 'production') {
    const h = parsed.hostname.toLowerCase();
    if (h === 'localhost' || h === '127.0.0.1' || h === '::1') {
      throw new BadRequestException(
        'Loopback database hosts are not allowed in production.'
      );
    }
  }

  return trimmed;
}

/**
 * Masks credentials in a PostgreSQL URL so plaintext passwords are never returned to the browser.
 */
export function maskPostgresUrl(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.password) {
      parsed.password = '********';
    }
    return parsed.toString();
  } catch {
    return 'postgresql://****@****/neondb';
  }
}

export function encryptDatabaseUrl(rawUrl: string): string {
  const clean = validatePostgresUrl(rawUrl);
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(clean, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptDatabaseUrl(payload: string): string {
  const parts = String(payload || '').split(':');
  if (parts.length !== 3) {
    throw new Error('Corrupted encrypted database URL payload.');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const key = getVaultKey();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}
