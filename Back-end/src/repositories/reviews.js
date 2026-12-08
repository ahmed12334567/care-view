import { pool } from '../config/db.js';

export async function insertReview(connection, { bookingId, customerId, providerId, rating, comment }) {
  const [result] = await connection.execute('INSERT INTO reviews (booking_id, customer_id, provider_id, rating, comment) VALUES (?, ?, ?, ?, ?)', [bookingId, customerId, providerId, rating, comment || null]);
  const [[review]] = await connection.execute('SELECT * FROM reviews WHERE id = ?', [result.insertId]);
  return review;
}
export async function providerReviews(providerId, { limit, offset }) {
  const [[provider]] = await pool.execute('SELECT p.id FROM providers p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND u.is_active = 1 AND u.deleted_at IS NULL', [providerId]);
  if (!provider) return null;
  const [items] = await pool.execute('SELECT r.id, r.booking_id, r.provider_id, r.rating, r.comment, r.created_at, u.name AS customer_name FROM reviews r JOIN users u ON u.id = r.customer_id WHERE r.provider_id = ? ORDER BY r.created_at DESC, r.id DESC LIMIT ? OFFSET ?', [providerId, String(limit), String(offset)]);
  const [[summary]] = await pool.execute('SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(rating), 2), 0) AS average_rating FROM reviews WHERE provider_id = ?', [providerId]);
  return { items, total: Number(summary.total), averageRating: Number(summary.average_rating) };
}
