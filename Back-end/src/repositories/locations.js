import { pool } from '../config/db.js';

export async function governorates() {
  const [rows] = await pool.execute('SELECT id, name FROM governorates ORDER BY name');
  return rows;
}
export async function districts(governorateId) {
  const [rows] = await pool.execute('SELECT id, governorate_id, name FROM districts WHERE governorate_id = ? ORDER BY name', [governorateId]);
  return rows;
}
export async function villages(districtId) {
  const [rows] = await pool.execute('SELECT id, district_id, name FROM villages WHERE district_id = ? ORDER BY name', [districtId]);
  return rows;
}
export async function exists(table, id) {
  if (!['governorates', 'districts'].includes(table)) throw new Error('Invalid location table');
  const [[row]] = await pool.execute(`SELECT id FROM ${table} WHERE id = ?`, [id]);
  return Boolean(row);
}
