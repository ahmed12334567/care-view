import { pool } from '../config/db.js';

export async function listServices({ limit, offset }, includeInactive = false) {
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const [items] = await pool.execute(`SELECT id, name, description, base_price, duration_minutes, is_active, created_at, updated_at FROM services ${where} ORDER BY id LIMIT ? OFFSET ?`, [String(limit), String(offset)]);
  const [[{ total }]] = await pool.execute(`SELECT COUNT(*) AS total FROM services ${where}`);
  return { items, total };
}
export async function findService(id, includeInactive = false) {
  const [[service]] = await pool.execute(`SELECT id, name, description, base_price, duration_minutes, is_active, created_at, updated_at FROM services WHERE id = ? ${includeInactive ? '' : 'AND is_active = 1'}`, [id]);
  return service;
}
export async function insertService(data) {
  const [result] = await pool.execute('INSERT INTO services (name, description, base_price, duration_minutes, is_active) VALUES (?, ?, ?, ?, ?)', [data.name, data.description, data.basePrice, data.durationMinutes, data.isActive ? 1 : 0]);
  return result.insertId;
}
export async function updateService(id, data) {
  await pool.execute('UPDATE services SET name = ?, description = ?, base_price = ?, duration_minutes = ?, is_active = ? WHERE id = ?', [data.name, data.description, data.basePrice, data.durationMinutes, data.isActive ? 1 : 0, id]);
}
export async function deactivateService(id) {
  await pool.execute('UPDATE services SET is_active = 0 WHERE id = ?', [id]);
}
