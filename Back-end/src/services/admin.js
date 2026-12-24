import { withTransaction } from '../config/db.js';
import * as repository from '../repositories/admin.js';
import * as bookingService from './bookings.js';
import { createNotification } from '../repositories/notifications.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';
import { certificateDownloadUrl } from '../config/storage.js';

export async function users(query) {
  const paging = getPagination(query);
  const { items, total } = await repository.listUsers(query, paging);
  return paginated(items, total, paging.page, paging.limit);
}
export async function providers(query) {
  const paging = getPagination(query);
  const { items, total } = await repository.listProviders(query, paging);
  return paginated(items, total, paging.page, paging.limit);
}
export async function provider(id) {
  const result = await repository.providerDetails(id);
  if (!result) throw new AppError(404, 'Provider not found');
  return { ...result, certificates: result.certificates.map(({ public_id, ...certificate }) => ({ ...certificate, url: certificateDownloadUrl(public_id), expiresIn: 300 })) };
}
export async function setUserStatus(actor, id, isActive) {
  if (id === actor.id) throw new AppError(422, 'Administrators cannot change their own account status');
  return withTransaction(async connection => {
    // Lock provider before user, consistently with booking and profile operations.
    const [[provider]] = await connection.execute('SELECT id FROM providers WHERE user_id = ? FOR UPDATE', [id]);
    const [[user]] = await connection.execute('SELECT id, role, deleted_at FROM users WHERE id = ? FOR UPDATE', [id]);
    if (!user || user.deleted_at) throw new AppError(404, 'User not found');
    if (user.role === 'admin') throw new AppError(403, 'Administrator accounts cannot be modified through this endpoint');
    if (!isActive) {
      const [[activeBooking]] = await connection.execute("SELECT id FROM bookings WHERE (customer_id = ? OR provider_id = ?) AND status IN ('pending', 'accepted') LIMIT 1 FOR UPDATE", [id, provider?.id || 0]);
      if (activeBooking) throw new AppError(409, 'Resolve pending and accepted bookings before deactivating this user');
      await connection.execute('UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, UTC_TIMESTAMP()) WHERE user_id = ?', [id]);
    }
    await connection.execute('UPDATE users SET is_active = ? WHERE id = ?', [isActive ? 1 : 0, id]);
    return { id, is_active: isActive };
  });
}
export async function verifyProvider(actor, id, body) {
  return withTransaction(async connection => {
    const [[provider]] = await connection.execute('SELECT * FROM providers WHERE id = ? FOR UPDATE', [id]);
    if (!provider) throw new AppError(404, 'Provider not found');
    const [[user]] = await connection.execute('SELECT id, is_active, deleted_at FROM users WHERE id = ? FOR UPDATE', [provider.user_id]);
    if (!user || !user.is_active || user.deleted_at) throw new AppError(409, 'Provider account is inactive');
    if (body.status === 'approved') {
      const [[certificate]] = await connection.execute('SELECT id FROM provider_certificates WHERE provider_id = ? LIMIT 1', [id]);
      if (!certificate) throw new AppError(409, 'At least one certificate is required before approval');
    } else {
      const [[booking]] = await connection.execute("SELECT id FROM bookings WHERE provider_id = ? AND status IN ('pending', 'accepted') LIMIT 1 FOR UPDATE", [id]);
      if (booking) throw new AppError(409, 'Resolve active bookings before rejecting an approved provider');
    }
    await connection.execute('UPDATE providers SET verification_status = ?, verification_notes = ?, verified_by = ?, verified_at = UTC_TIMESTAMP() WHERE id = ?', [body.status, body.notes || null, actor.id, id]);
    await createNotification(connection, { userId: provider.user_id, type: `provider_${body.status}`, title: `Provider profile ${body.status}`, message: body.notes || `Your provider profile has been ${body.status}.` });
    return repository.providerDetails(id, connection);
  });
}
export const statistics = repository.statistics;
export const bookings = (actor, query) => bookingService.list(actor, query, { forcePaginated: true });
