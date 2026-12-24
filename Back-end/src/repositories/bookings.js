import { pool } from '../config/db.js';
import { toIsoUtc } from '../utils/date.js';

const detailSelect = `SELECT b.*, p.user_id AS provider_user_id, cu.name AS customer_name, cu.phone AS customer_phone, pu.name AS provider_name, pu.phone AS provider_phone, s.name AS service_name, s.duration_minutes, r.id AS review_id, r.rating AS review_rating, r.comment AS review_comment FROM bookings b JOIN providers p ON p.id = b.provider_id JOIN users cu ON cu.id = b.customer_id JOIN users pu ON pu.id = p.user_id JOIN services s ON s.id = b.service_id LEFT JOIN reviews r ON r.booking_id = b.id`;

function formatBooking(row) {
  if (!row) return row;
  const { review_id, review_rating, review_comment, ...rest } = row;
  return {
    ...rest,
    service_title: row.service_name,
    user_id: row.customer_id,
    duration_minutes: Number(row.duration_minutes),
    price: Number(row.price),
    price_at_booking: Number(row.price),
    status: row.status === 'accepted' ? 'confirmed' : row.status,
    notes: row.notes ?? '',
    start_at: toIsoUtc(row.start_at),
    end_at: toIsoUtc(row.end_at),
    completed_at: toIsoUtc(row.completed_at),
    created_at: toIsoUtc(row.created_at),
    updated_at: toIsoUtc(row.updated_at),
    review: review_id
      ? { id: review_id, rating: Number(review_rating), comment: review_comment ?? '' }
      : null,
  };
}

export async function findBooking(id, executor = pool) {
  const [[booking]] = await executor.execute(`${detailSelect} WHERE b.id = ?`, [id]);
  return formatBooking(booking);
}
export async function lockProvider(connection, providerId) {
  const [[provider]] = await connection.execute('SELECT * FROM providers WHERE id = ? FOR UPDATE', [providerId]);
  return provider;
}
export async function lockBooking(connection, id) {
  const [[booking]] = await connection.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [id]);
  return booking;
}
export async function findOverlap(connection, providerId, customerId, startAt, endAt, excludeId = 0) {
  const [[booking]] = await connection.execute("SELECT id FROM bookings WHERE (provider_id = ? OR customer_id = ?) AND status IN ('pending', 'accepted') AND start_at < ? AND end_at > ? AND id <> ? LIMIT 1 FOR UPDATE", [providerId, customerId, endAt, startAt, excludeId]);
  return booking;
}
export async function insertBooking(connection, values) {
  const [result] = await connection.execute('INSERT INTO bookings (customer_id, provider_id, service_id, start_at, end_at, price, address, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)', values);
  return result.insertId;
}
export async function history(actor, query, { limit, offset }) {
  const conditions = [];
  const values = [];
  if (actor.role !== 'admin') {
    conditions.push('(b.customer_id = ? OR p.user_id = ?)');
    values.push(actor.id, actor.id);
  }
  if (query.status) {
    conditions.push('b.status = ?');
    values.push(query.status === 'confirmed' ? 'accepted' : query.status);
  }
  const where = conditions.length ? ` WHERE ${conditions.join(' AND ')}` : '';
  const [items] = await pool.execute(`${detailSelect}${where} ORDER BY b.start_at DESC, b.id DESC LIMIT ? OFFSET ?`, [...values, String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM bookings b JOIN providers p ON p.id = b.provider_id${where}`, values);
  return { items: items.map(formatBooking), total };
}
