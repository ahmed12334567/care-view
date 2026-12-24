import { pool } from '../config/db.js';

export const publicColumns = 'id, name, email, phone, bio, role, governorate_id, district_id, village_id, is_active, created_at, updated_at';

export async function findUserById(id, executor = pool, lock = false) {
  const [rows] = await executor.execute(`SELECT ${publicColumns} FROM users WHERE id = ? AND deleted_at IS NULL${lock ? ' FOR UPDATE' : ''}`, [id]);
  return rows[0];
}

export async function findUserForLogin(email, executor = pool) {
  const [rows] = await executor.execute('SELECT * FROM users WHERE email = ? AND deleted_at IS NULL LIMIT 1', [email]);
  return rows[0];
}

export async function insertUser(executor, data, passwordHash) {
  const [result] = await executor.execute(
    'INSERT INTO users (name, email, password_hash, phone, bio, governorate_id, district_id, village_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [data.name, data.email, passwordHash, data.phone ?? null, data.bio ?? null, data.governorateId ?? null, data.districtId ?? null, data.villageId ?? null]
  );
  return result.insertId;
}

export async function updateUser(executor, id, data) {
  await executor.execute(
    'UPDATE users SET name = ?, email = ?, phone = ?, bio = ?, governorate_id = ?, district_id = ?, village_id = ? WHERE id = ?',
    [data.name, data.email, data.phone, data.bio, data.governorateId, data.districtId, data.villageId, id]
  );
}
