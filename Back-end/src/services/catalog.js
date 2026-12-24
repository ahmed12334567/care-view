import { randomUUID } from 'node:crypto';
import { withTransaction } from '../config/db.js';
import * as repository from '../repositories/catalog.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

async function resolveOrCreateProvider(connection, { providerId, providerName }) {
  if (providerId) {
    const [[provider]] = await connection.execute(
      `SELECT p.id, u.name
       FROM providers p
       JOIN users u ON u.id = p.user_id
       WHERE p.id = ? AND p.verification_status = 'approved' AND u.is_active = 1 AND u.deleted_at IS NULL
       LIMIT 1`,
      [providerId]
    );
    if (!provider) throw new AppError(422, 'Selected provider must exist, be active, and be approved');
    return { providerId: provider.id, providerName: providerName || provider.name };
  }
  if (!providerName) return { providerId: null, providerName: null };

  const [[existing]] = await connection.execute(
    `SELECT p.id, u.name
     FROM providers p
     JOIN users u ON u.id = p.user_id
     WHERE u.name = ? AND p.verification_status = 'approved' AND u.is_active = 1 AND u.deleted_at IS NULL
     ORDER BY p.id
     LIMIT 1`,
    [providerName]
  );
  if (existing) return { providerId: existing.id, providerName: existing.name };

  const email = `provider-${randomUUID()}@managed.careview.invalid`;
  const [userRes] = await connection.execute(
    `INSERT INTO users (name, email, password_hash, role, is_active) VALUES (?, ?, '!disabled!', 'provider', 1)`,
    [providerName, email]
  );
  const [provRes] = await connection.execute(
    `INSERT INTO providers (user_id, bio, verification_status, verified_at) VALUES (?, ?, 'approved', UTC_TIMESTAMP())`,
    [userRes.insertId, `مقدم خدمة معتمد: ${providerName}`]
  );
  return { providerId: provRes.insertId, providerName };
}

async function syncServiceProvider(connection, { providerId, serviceId, price, availability }) {
  if (!providerId) return;
  await connection.execute(
    `INSERT INTO provider_services (provider_id, service_id, price) VALUES (?, ?, ?)
     ON DUPLICATE KEY UPDATE price = VALUES(price)`,
    [providerId, serviceId, price]
  );
  if (!Array.isArray(availability) || availability.length === 0) return;

  const [existingSlots] = await connection.execute(
    'SELECT weekday, start_time, end_time FROM provider_availability WHERE provider_id = ?',
    [providerId]
  );
  for (const slot of availability) {
    const startSql = `${slot.startTime}:00`;
    const endSql = `${slot.endTime}:00`;
    const overlaps = existingSlots.some(
      ex => Number(ex.weekday) === Number(slot.weekday) && startSql < String(ex.end_time) && endSql > String(ex.start_time)
    );
    if (!overlaps) {
      await connection.execute(
        'INSERT IGNORE INTO provider_availability (provider_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)',
        [providerId, slot.weekday, startSql, endSql]
      );
      existingSlots.push({ weekday: slot.weekday, start_time: startSql, end_time: endSql });
    }
  }
}

export async function list(query, user, { forcePaginated = false } = {}) {
  const unpaginated = !forcePaginated && query.page === undefined && query.limit === undefined;
  const pagination = unpaginated ? { page: 1, limit: 100, offset: 0 } : getPagination(query);
  const includeInactive = user?.role === 'admin' && query.includeInactive === 'true';
  const result = await repository.listServices(pagination, includeInactive, {
    q: query.q?.trim() || '',
    category: query.category?.trim() || '',
  });
  if (unpaginated) return result.items;
  return paginated(result.items, result.total, pagination.page, pagination.limit);
}

export async function details(id, user) {
  const service = await repository.findService(id, user?.role === 'admin');
  if (!service) throw new AppError(404, 'Service not found');
  return service;
}

export async function create(data) {
  return withTransaction(async connection => {
    const resolved = await resolveOrCreateProvider(connection, {
      providerId: data.providerId ?? null,
      providerName: data.providerName ?? null,
    });
    const id = await repository.insertService({
      ...data,
      category: data.category ?? null,
      providerName: resolved.providerName,
      defaultProviderId: resolved.providerId,
      description: data.description ?? '',
      isActive: data.isActive ?? true,
    }, connection);
    await syncServiceProvider(connection, {
      providerId: resolved.providerId,
      serviceId: id,
      price: data.basePrice,
      availability: data.availability,
    });
    return repository.findService(id, true, connection);
  });
}

export async function update(id, data) {
  return withTransaction(async connection => {
    const current = await repository.findService(id, true, connection);
    if (!current) throw new AppError(404, 'Service not found');
    const resolved = (data.providerId !== undefined || data.providerName !== undefined)
      ? await resolveOrCreateProvider(connection, {
          providerId: data.providerId ?? null,
          providerName: data.providerName ?? null,
        })
      : { providerId: current.provider_id, providerName: current.provider_name };
    const nextPrice = data.basePrice ?? current.base_price;
    await repository.updateService(id, {
      name: data.name ?? current.name,
      category: data.category !== undefined ? data.category : current.category,
      providerName: resolved.providerName,
      defaultProviderId: resolved.providerId,
      description: data.description ?? current.description,
      basePrice: nextPrice,
      durationMinutes: data.durationMinutes ?? current.duration_minutes,
      isActive: data.isActive ?? Boolean(current.is_active),
    }, connection);
    await syncServiceProvider(connection, {
      providerId: resolved.providerId,
      serviceId: id,
      price: nextPrice,
      availability: data.availability,
    });
    return repository.findService(id, true, connection);
  });
}

export async function remove(id) {
  await details(id, { role: 'admin' });
  await repository.deactivateService(id);
}
