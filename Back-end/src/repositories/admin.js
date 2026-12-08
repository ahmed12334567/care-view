import { pool } from '../config/db.js';

export async function listUsers(query, { limit, offset }) {
  const conditions = ['deleted_at IS NULL'];
  const values = [];
  if (query.role) { conditions.push('role = ?'); values.push(query.role); }
  if (query.isActive !== undefined) { conditions.push('is_active = ?'); values.push(query.isActive === 'true' ? 1 : 0); }
  if (query.search) { conditions.push('(name LIKE ? OR email LIKE ?)'); values.push(`%${query.search}%`, `%${query.search}%`); }
  const where = `WHERE ${conditions.join(' AND ')}`;
  const [items] = await pool.execute(`SELECT id, name, email, phone, role, governorate_id, district_id, village_id, is_active, created_at, updated_at FROM users ${where} ORDER BY id DESC LIMIT ? OFFSET ?`, [...values, String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM users ${where}`, values);
  return { items, total };
}
export async function listProviders(query, { limit, offset }) {
  const values = [];
  let condition = 'WHERE u.deleted_at IS NULL';
  if (query.status) { condition += ' AND p.verification_status = ?'; values.push(query.status); }
  const [items] = await pool.execute(`SELECT p.*, u.name, u.email, u.phone, u.is_active, (SELECT COUNT(*) FROM provider_certificates pc WHERE pc.provider_id = p.id) AS certificate_count FROM providers p JOIN users u ON u.id = p.user_id ${condition} ORDER BY p.id DESC LIMIT ? OFFSET ?`, [...values, String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM providers p JOIN users u ON u.id = p.user_id ${condition}`, values);
  return { items, total };
}
export async function providerDetails(id, executor = pool) {
  const [[provider]] = await executor.execute('SELECT p.*, u.name, u.email, u.phone, u.is_active FROM providers p JOIN users u ON u.id = p.user_id WHERE p.id = ? AND u.deleted_at IS NULL', [id]);
  if (!provider) return null;
  const [certificates] = await executor.execute('SELECT id, public_id, original_name, created_at FROM provider_certificates WHERE provider_id = ? ORDER BY id', [id]);
  return { ...provider, certificates };
}
export async function statistics() {
  const [[users]] = await pool.execute("SELECT COUNT(*) AS total, COALESCE(SUM(is_active = 1), 0) AS active, COALESCE(SUM(role = 'provider'), 0) AS providers FROM users WHERE deleted_at IS NULL");
  const [providerStatuses] = await pool.execute('SELECT verification_status AS status, COUNT(*) AS total FROM providers GROUP BY verification_status');
  const [bookingStatuses] = await pool.execute('SELECT status, COUNT(*) AS total FROM bookings GROUP BY status');
  const [[bookings]] = await pool.execute("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN status = 'completed' THEN price ELSE 0 END), 0) AS completed_value, COALESCE(SUM(start_at >= UTC_DATE() AND start_at < UTC_DATE() + INTERVAL 1 DAY), 0) AS today FROM bookings");
  const [[reviews]] = await pool.execute('SELECT COUNT(*) AS total, COALESCE(ROUND(AVG(rating), 2), 0) AS average_rating FROM reviews');
  const [[services]] = await pool.execute('SELECT COUNT(*) AS total, COALESCE(SUM(is_active = 1), 0) AS active FROM services');
  return { users, providersByStatus: providerStatuses, bookings: { ...bookings, byStatus: bookingStatuses }, reviews, services };
}
