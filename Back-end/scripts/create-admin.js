import bcrypt from 'bcrypt';
import { pool } from '../src/config/db.js';
import { env } from '../src/config/env.js';

try {
  const name = process.env.ADMIN_NAME || 'Care View Admin';
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new Error('Set a valid ADMIN_EMAIL');
  if (name.length < 2 || name.length > 120) throw new Error('ADMIN_NAME must be 2-120 characters');
  if (password.length < 12 || Buffer.byteLength(password, 'utf8') > 72) throw new Error('ADMIN_PASSWORD must be at least 12 characters and at most 72 UTF-8 bytes');
  const hash = await bcrypt.hash(password, env.bcryptRounds);
  await pool.execute('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)', [name, email, hash, 'admin']);
  console.log('Administrator created. Remove ADMIN_PASSWORD from your environment after use.');
} catch (error) {
  console.error(error.code === 'ER_DUP_ENTRY' ? 'That email already exists; no account was changed.' : error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
