import bcrypt from 'bcrypt';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { findUserById, updateUser } from '../repositories/users.js';
import { validateLocation } from './locationValidation.js';
import AppError from '../utils/AppError.js';

export async function getProfile(userId) {
  const user = await findUserById(userId);
  if (!user || !user.is_active) throw new AppError(404, 'User not found');
  return user;
}

export async function updateProfile(userId, data) {
  return withTransaction(async connection => {
    const user = await findUserById(userId, connection, true);
    if (!user || !user.is_active) throw new AppError(404, 'User not found');
    const updated = {
      name: data.name ?? user.name,
      email: data.email ?? user.email,
      phone: Object.hasOwn(data, 'phone') ? data.phone : user.phone,
      bio: Object.hasOwn(data, 'bio') ? data.bio : user.bio,
      governorateId: Object.hasOwn(data, 'governorateId') ? data.governorateId : user.governorate_id,
      districtId: Object.hasOwn(data, 'districtId') ? data.districtId : user.district_id,
      villageId: Object.hasOwn(data, 'villageId') ? data.villageId : user.village_id
    };
    await validateLocation(connection, updated);
    await updateUser(connection, userId, updated);
    return findUserById(userId, connection);
  });
}

export async function deleteAccount(userId, password) {
  return withTransaction(async connection => {
    // Same provider-first order used by booking mutations.
    const [providers] = await connection.execute('SELECT id FROM providers WHERE user_id = ? FOR UPDATE', [userId]);
    const [users] = await connection.execute('SELECT id, role, password_hash FROM users WHERE id = ? AND is_active = 1 AND deleted_at IS NULL FOR UPDATE', [userId]);
    const user = users[0];
    if (!user) throw new AppError(404, 'User not found');
    if (!await bcrypt.compare(password, user.password_hash)) throw new AppError(401, 'Incorrect password');
    if (user.role === 'admin') throw new AppError(409, 'Administrator accounts must be managed by another administrator');
    const [active] = await connection.execute(
      `SELECT id FROM bookings WHERE status IN ('pending','accepted') AND
       (customer_id = ? OR provider_id = ?) LIMIT 1 FOR UPDATE`, [userId, providers[0]?.id ?? 0]
    );
    if (active.length) throw new AppError(409, 'Cancel or finish active bookings before deleting the account');
    await connection.execute(
      `UPDATE users SET name = 'Deleted user', email = ?, phone = NULL, bio = NULL, password_hash = ?,
       governorate_id = NULL, district_id = NULL, village_id = NULL, is_active = 0, deleted_at = UTC_TIMESTAMP() WHERE id = ?`,
      [`deleted-${userId}-${randomUUID()}@deleted.invalid`, randomUUID(), userId]
    );
    if (providers.length) {
      await connection.execute("UPDATE providers SET bio = NULL, verification_status = 'rejected', verification_notes = 'Account deleted' WHERE id = ?", [providers[0].id]);
    }
    await connection.execute('UPDATE auth_sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL', [userId]);
  });
}
