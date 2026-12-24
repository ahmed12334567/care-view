import { withTransaction } from '../config/db.js';
import * as repository from '../repositories/bookings.js';
import { createNotification } from '../repositories/notifications.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

const toSql = date => date.toISOString().slice(0, 19).replace('T', ' ');
const fromSql = date => new Date(`${date.replace(' ', 'T')}Z`);

async function lockParticipants(connection, customerId, providerUserId, requireActive = true) {
  const [users] = await connection.execute('SELECT id, is_active, deleted_at FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE', [customerId, providerUserId]);
  if (users.length !== 2 || (requireActive && users.some(user => !user.is_active || user.deleted_at))) {
    throw new AppError(409, 'Both booking participants must have active accounts');
  }
}

async function assertAvailable(connection, providerId, start, end) {
  if (start.toISOString().slice(0, 10) !== end.toISOString().slice(0, 10)) {
    throw new AppError(422, 'A booking must start and finish on the same UTC day');
  }
  const startTime = start.toISOString().slice(11, 19);
  const endTime = end.toISOString().slice(11, 19);
  const [[availability]] = await connection.execute('SELECT id FROM provider_availability WHERE provider_id = ? AND weekday = ? AND start_time <= ? AND end_time >= ? LIMIT 1', [providerId, start.getUTCDay(), startTime, endTime]);
  if (!availability) throw new AppError(409, 'Requested time is outside provider availability');
}

async function resolveProviderForService(connection, serviceId, actorId, start) {
  const [[service]] = await connection.execute(
    'SELECT id, duration_minutes, default_provider_id FROM services WHERE id = ? AND is_active = 1',
    [serviceId]
  );
  if (!service) throw new AppError(404, 'Service not found');

  const [candidates] = await connection.execute(
    `SELECT p.id, p.user_id
     FROM providers p
     JOIN users u ON u.id = p.user_id
     LEFT JOIN provider_services ps ON ps.provider_id = p.id AND ps.service_id = ?
     WHERE p.verification_status = 'approved'
       AND u.is_active = 1
       AND u.deleted_at IS NULL
       AND (p.id = ? OR ps.service_id = ?)
     ORDER BY (p.id = ?) DESC, p.id ASC`,
    [serviceId, service.default_provider_id || 0, serviceId, service.default_provider_id || 0]
  );
  const nonSelf = candidates.filter(c => c.user_id !== actorId);
  if (!nonSelf.length) {
    if (candidates.length) throw new AppError(422, 'You cannot book your own services');
    throw new AppError(404, 'Approved provider not found for this service');
  }
  if (nonSelf.length === 1) return nonSelf[0].id;

  const end = new Date(start.getTime() + service.duration_minutes * 60000);
  if (start.toISOString().slice(0, 10) === end.toISOString().slice(0, 10)) {
    const startTime = start.toISOString().slice(11, 19);
    const endTime = end.toISOString().slice(11, 19);
    for (const candidate of nonSelf) {
      const [[avail]] = await connection.execute(
        'SELECT id FROM provider_availability WHERE provider_id = ? AND weekday = ? AND start_time <= ? AND end_time >= ? LIMIT 1',
        [candidate.id, start.getUTCDay(), startTime, endTime]
      );
      if (avail) return candidate.id;
    }
  }
  return nonSelf[0].id;
}

export async function create(actor, body) {
  const start = new Date(body.startAt);
  if (!Number.isFinite(start.getTime()) || start <= new Date()) throw new AppError(422, 'Booking start must be in the future');
  return withTransaction(async connection => {
    const targetProviderId = body.providerId || await resolveProviderForService(connection, body.serviceId, actor.id, start);
    // All booking writers acquire this row first; this serializes overlap checks.
    const provider = await repository.lockProvider(connection, targetProviderId);
    if (!provider || provider.verification_status !== 'approved') throw new AppError(404, 'Approved provider not found');
    if (provider.user_id === actor.id) throw new AppError(422, 'You cannot book your own services');
    await lockParticipants(connection, actor.id, provider.user_id);
    if (start <= new Date()) throw new AppError(422, 'Booking start must be in the future');
    const [[service]] = body.providerId
      ? await connection.execute(
          'SELECT ps.price, s.duration_minutes FROM provider_services ps JOIN services s ON s.id = ps.service_id WHERE ps.provider_id = ? AND ps.service_id = ? AND s.is_active = 1 FOR UPDATE',
          [targetProviderId, body.serviceId]
        )
      : await connection.execute(
          'SELECT COALESCE(ps.price, s.base_price) AS price, s.duration_minutes FROM services s LEFT JOIN provider_services ps ON ps.service_id = s.id AND ps.provider_id = ? WHERE s.id = ? AND s.is_active = 1 AND (ps.provider_id IS NOT NULL OR s.default_provider_id = ?) FOR UPDATE',
          [targetProviderId, body.serviceId, targetProviderId]
        );
    if (!service) throw new AppError(404, 'Provider does not offer this active service');
    const end = new Date(start.getTime() + service.duration_minutes * 60000);
    await assertAvailable(connection, provider.id, start, end);
    const startAt = toSql(start);
    const endAt = toSql(end);
    if (await repository.findOverlap(connection, provider.id, actor.id, startAt, endAt)) throw new AppError(409, 'Provider or customer already has an overlapping booking');
    const bookingAddress = body.address?.trim() || 'العنوان المسجل بالحساب';
    const id = await repository.insertBooking(connection, [actor.id, provider.id, body.serviceId, startAt, endAt, service.price, bookingAddress, body.notes || null]);
    await createNotification(connection, { userId: provider.user_id, type: 'booking_created', title: 'New booking request', message: 'You have received a new booking request.', bookingId: id });
    await createNotification(connection, { userId: actor.id, type: 'booking_created', title: 'Booking requested', message: 'Your booking request is waiting for provider acceptance.', bookingId: id });
    return repository.findBooking(id, connection);
  });
}

export async function get(actor, id) {
  const booking = await repository.findBooking(id);
  if (!booking || (actor.role !== 'admin' && booking.customer_id !== actor.id && booking.provider_user_id !== actor.id)) throw new AppError(404, 'Booking not found');
  return booking;
}

export async function list(actor, query, { forcePaginated = false } = {}) {
  const unpaginated = !forcePaginated && query.page === undefined && query.limit === undefined;
  const paging = unpaginated ? { page: 1, limit: 100, offset: 0 } : getPagination(query);
  const { items, total } = await repository.history(actor, query, paging);
  if (unpaginated) return items;
  return paginated(items, total, paging.page, paging.limit);
}

export async function transition(actor, id, action, body = {}) {
  // Read only the immutable provider ID before acquiring locks in a stable order.
  const initial = await get(actor, id);
  return withTransaction(async connection => {
    const provider = await repository.lockProvider(connection, initial.provider_id);
    if (!provider) throw new AppError(404, 'Booking not found');
    await lockParticipants(connection, initial.customer_id, provider.user_id, false);
    const booking = await repository.lockBooking(connection, id);
    if (!provider || !booking) throw new AppError(404, 'Booking not found');
    const isAdmin = actor.role === 'admin';
    const isProvider = provider.user_id === actor.id;
    const isCustomer = booking.customer_id === actor.id;
    if (!isAdmin && !isProvider && !isCustomer) throw new AppError(404, 'Booking not found');
    if (action !== 'cancel' && !isProvider && !isAdmin) throw new AppError(403, 'Only the assigned provider or an admin may perform this action');
    const now = new Date();
    const start = fromSql(booking.start_at);
    const end = fromSql(booking.end_at);
    let status;
    if (action === 'accept' || action === 'reject') {
      if (booking.status !== 'pending') throw new AppError(409, 'Only pending bookings can be accepted or rejected');
      if (action === 'accept') {
        if (start <= now) throw new AppError(409, 'A booking cannot be accepted after its start');
        if (provider.verification_status !== 'approved') throw new AppError(409, 'Provider is not approved');
        await lockParticipants(connection, booking.customer_id, provider.user_id);
        await assertAvailable(connection, provider.id, start, end);
        if (await repository.findOverlap(connection, provider.id, booking.customer_id, booking.start_at, booking.end_at, id)) throw new AppError(409, 'An overlapping booking exists');
      }
      status = action === 'accept' ? 'accepted' : 'rejected';
    } else if (action === 'cancel') {
      if (!['pending', 'accepted'].includes(booking.status)) throw new AppError(409, 'Only pending or accepted bookings can be cancelled');
      if (!isAdmin && start <= now) throw new AppError(409, 'Contact an administrator to cancel a booking after its start');
      status = 'cancelled';
    } else if (action === 'complete') {
      if (booking.status !== 'accepted') throw new AppError(409, 'Only accepted bookings can be completed');
      if (end > now) throw new AppError(409, 'A booking cannot be completed before its end');
      status = 'completed';
    } else {
      throw new AppError(422, 'Unknown booking action');
    }
    await connection.execute('UPDATE bookings SET status = ?, cancel_reason = ?, completed_at = CASE WHEN ? = \'completed\' THEN UTC_TIMESTAMP() ELSE completed_at END WHERE id = ?', [status, status === 'cancelled' ? body.reason || null : booking.cancel_reason, status, id]);
    for (const userId of [booking.customer_id, provider.user_id]) {
      await createNotification(connection, { userId, type: `booking_${status}`, title: `Booking ${status}`, message: `Booking #${id} has been ${status}.`, bookingId: id });
    }
    return repository.findBooking(id, connection);
  });
}
