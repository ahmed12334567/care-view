import { pool } from '../config/db.js';

export async function insertSession(executor, { id, userId, expiresAt }) {
  await executor.execute('INSERT INTO auth_sessions (id, user_id, expires_at) VALUES (?, ?, ?)', [id, userId, expiresAt]);
}

export async function revokeSession(sessionId, userId) {
  await pool.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE id = ? AND user_id = ? AND revoked_at IS NULL', [sessionId, userId]);
}

export async function findAuthenticatedUser(sessionId, userId) {
  const [rows] = await pool.execute(
    `SELECT u.id, u.name, u.email, u.role FROM auth_sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id = ? AND u.id = ? AND s.revoked_at IS NULL AND s.expires_at > UTC_TIMESTAMP()
       AND u.is_active = 1 AND u.deleted_at IS NULL`, [sessionId, userId]
  );
  return rows[0];
}
