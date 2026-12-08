import { pool } from '../config/db.js';

export async function createNotification(executor = pool, { userId, type, title, message, bookingId = null }) {
  const [result] = await executor.execute('INSERT INTO notifications (user_id, type, title, message, data) VALUES (?, ?, ?, ?, ?)', [userId, type, title, message, bookingId === null ? null : JSON.stringify({ bookingId })]);
  return result.insertId;
}
export async function listNotifications(userId, { limit, offset, unreadOnly }) {
  const condition = unreadOnly ? ' AND is_read = 0' : '';
  const [items] = await pool.execute(`SELECT * FROM notifications WHERE user_id = ?${condition} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [userId, String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM notifications WHERE user_id = ?${condition}`, [userId]);
  const [[{ unread }]] = await pool.execute('SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0', [userId]);
  return { items, total, unread: Number(unread) };
}
export async function readNotification(userId, id) {
  await pool.execute('UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, UTC_TIMESTAMP()) WHERE id = ? AND user_id = ?', [id, userId]);
  const [[row]] = await pool.execute('SELECT * FROM notifications WHERE id = ? AND user_id = ?', [id, userId]);
  return row;
}
export async function readAllNotifications(userId) {
  const [result] = await pool.execute('UPDATE notifications SET is_read = 1, read_at = UTC_TIMESTAMP() WHERE user_id = ? AND is_read = 0', [userId]);
  return result.affectedRows;
}
