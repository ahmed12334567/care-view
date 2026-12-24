import { pool } from '../config/db.js';

const publicColumns = `p.id, p.bio, p.verification_status, u.name,
  u.governorate_id, u.district_id, u.village_id,
  g.name AS governorate_name, d.name AS district_name, v.name AS village_name,
  COALESCE(r.average_rating, 0) AS average_rating, COALESCE(r.review_count, 0) AS review_count`;
const publicJoins = `FROM providers p JOIN users u ON u.id = p.user_id
  LEFT JOIN governorates g ON g.id = u.governorate_id
  LEFT JOIN districts d ON d.id = u.district_id LEFT JOIN villages v ON v.id = u.village_id
  LEFT JOIN (SELECT provider_id, ROUND(AVG(rating), 2) AS average_rating, COUNT(*) AS review_count FROM reviews GROUP BY provider_id) r ON r.provider_id = p.id`;

export async function list(query, { limit, offset }) {
  const clauses = ["p.verification_status = 'approved'", 'u.is_active = 1', 'u.deleted_at IS NULL'];
  const params = [];
  for (const [key, column] of [['governorateId', 'u.governorate_id'], ['districtId', 'u.district_id'], ['villageId', 'u.village_id']]) {
    if (query[key]) { clauses.push(`${column} = ?`); params.push(Number(query[key])); }
  }
  if (query.serviceId) {
    clauses.push('EXISTS (SELECT 1 FROM provider_services ps JOIN services s ON s.id = ps.service_id WHERE ps.provider_id = p.id AND ps.service_id = ? AND s.is_active = 1)');
    params.push(Number(query.serviceId));
  }
  const where = `WHERE ${clauses.join(' AND ')}`;
  const [items] = await pool.execute(`SELECT ${publicColumns} ${publicJoins} ${where} ORDER BY average_rating DESC, p.id DESC LIMIT ? OFFSET ?`, [...params, String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total ${publicJoins} ${where}`, params);
  return { items, total };
}
export async function publicDetails(id) {
  const [[row]] = await pool.execute(`SELECT ${publicColumns} ${publicJoins} WHERE p.id = ? AND p.verification_status = 'approved' AND u.is_active = 1 AND u.deleted_at IS NULL`, [id]);
  return row;
}
export async function byUser(userId, executor = pool, lock = false) {
  const [[row]] = await executor.execute(`SELECT * FROM providers WHERE user_id = ? ${lock ? 'FOR UPDATE' : ''}`, [userId]);
  return row;
}
export async function services(providerId, executor = pool) {
  const [rows] = await executor.execute('SELECT s.id AS service_id, s.name, s.category, s.description, s.duration_minutes, ps.price FROM provider_services ps JOIN services s ON s.id = ps.service_id WHERE ps.provider_id = ? AND s.is_active = 1 ORDER BY s.id', [providerId]);
  return rows;
}
export async function availability(providerId, executor = pool) {
  const [rows] = await executor.execute('SELECT id, weekday, start_time, end_time FROM provider_availability WHERE provider_id = ? ORDER BY weekday, start_time', [providerId]);
  return rows;
}
export async function certificates(providerId, executor = pool) {
  const [rows] = await executor.execute('SELECT id, provider_id, public_id, original_name, created_at FROM provider_certificates WHERE provider_id = ? ORDER BY id', [providerId]);
  return rows;
}
export async function futureBookings(providerId, executor) {
  const [rows] = await executor.execute("SELECT id, service_id, start_at, end_at FROM bookings WHERE provider_id = ? AND status IN ('pending', 'accepted') AND end_at > UTC_TIMESTAMP()", [providerId]);
  return rows;
}
