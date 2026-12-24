import 'dotenv/config';
import { readFileSync } from 'node:fs';

function integer(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return value;
}

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret || jwtSecret.length < 32 || jwtSecret.startsWith('replace-with-')) {
  throw new Error('Set JWT_SECRET to a random secret of at least 32 characters');
}
if (!/^[a-zA-Z0-9_]+$/.test(process.env.DB_NAME || 'care_view')) {
  throw new Error('DB_NAME may contain only letters, digits and underscores');
}

export const env = Object.freeze({
  nodeEnv: process.env.NODE_ENV || 'development',
  port: integer('PORT', 5000, 0, 65535),
  dbHost: process.env.DB_HOST || '127.0.0.1',
  dbPort: integer('DB_PORT', 3306, 1, 65535),
  dbName: process.env.DB_NAME || 'care_view',
  dbUser: process.env.DB_USER || 'root',
  dbPassword: process.env.DB_PASSWORD || '',
  dbSsl: process.env.DB_SSL === 'true' ? { rejectUnauthorized: true, ...(process.env.DB_SSL_CA ? { ca: readFileSync(process.env.DB_SSL_CA, 'utf8') } : {}) } : undefined,
  dbAllowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true' && ['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST || '127.0.0.1'),
  dbConnectionLimit: integer('DB_CONNECTION_LIMIT', 10, 1, 100),
  jwtSecret,
  jwtTtlSeconds: integer('JWT_TTL_SECONDS', 86400, 60, 2592000),
  bcryptRounds: integer('BCRYPT_ROUNDS', 12, 10, 14),
  trustProxyHops: integer('TRUST_PROXY_HOPS', 0, 0, 10),
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:5173,http://127.0.0.1:5173')
    .split(',').map(value => value.trim()).filter(Boolean)
});
