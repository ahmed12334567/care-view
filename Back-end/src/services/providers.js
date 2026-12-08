import { pool, withTransaction } from '../config/db.js';
import * as repository from '../repositories/providers.js';
import { uploadCertificate, destroyCertificate, certificateDownloadUrl } from '../config/storage.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

export async function list(query) {
  const pagination = getPagination(query);
  const result = await repository.list(query, pagination);
  return paginated(result.items, result.total, pagination.page, pagination.limit);
}
export async function details(id) {
  const provider = await repository.publicDetails(id);
  if (!provider) throw new AppError(404, 'Provider not found');
  return { ...provider, services: await repository.services(id), availability: await repository.availability(id) };
}
export async function requireProvider(userId, executor = pool, lock = false) {
  const provider = await repository.byUser(userId, executor, lock);
  if (!provider) throw new AppError(404, 'Provider profile not found');
  return provider;
}
function certificateView(certificate) {
  const { public_id, ...publicFields } = certificate;
  return { ...publicFields, download_url: certificateDownloadUrl(public_id), download_expires_in: 300 };
}
export async function mine(userId) {
  const provider = await requireProvider(userId);
  const certificates = await repository.certificates(provider.id);
  return {
    ...provider, services: await repository.services(provider.id),
    availability: await repository.availability(provider.id), certificates: certificates.map(certificateView),
  };
}
export async function register(userId, data) {
  await withTransaction(async connection => {
    const [[user]] = await connection.execute('SELECT id, role, is_active, deleted_at FROM users WHERE id = ? FOR UPDATE', [userId]);
    if (!user || !user.is_active || user.deleted_at) throw new AppError(401, 'Account is no longer active');
    if (user.role === 'admin') throw new AppError(403, 'Admin accounts cannot register as providers');
    if (await repository.byUser(userId, connection)) throw new AppError(409, 'You are already registered as a provider');
    await connection.execute('INSERT INTO providers (user_id, bio) VALUES (?, ?)', [userId, data.bio]);
    await connection.execute("UPDATE users SET role = 'provider' WHERE id = ?", [userId]);
    await connection.execute('INSERT INTO notifications (user_id, type, title, message) VALUES (?, ?, ?, ?)', [userId, 'provider', 'Provider application submitted', 'Upload your certificates and wait for administrator verification.']);
  });
  return mine(userId);
}
export async function updateProfile(userId, data) {
  await withTransaction(async connection => {
    const provider = await requireProvider(userId, connection, true);
    await connection.execute('UPDATE providers SET bio = ? WHERE id = ?', [data.bio, provider.id]);
  });
  return mine(userId);
}

async function cleanUploads(uploads) {
  const results = await Promise.allSettled(uploads.map(upload => destroyCertificate(upload.public_id)));
  if (results.some(result => result.status === 'rejected')) console.error('Certificate upload cleanup failed');
}
export async function addCertificates(userId, files) {
  const provider = await requireProvider(userId);
  const current = await repository.certificates(provider.id);
  if (current.length + files.length > 10) throw new AppError(422, 'A provider can store at most 10 certificates');
  const [[active]] = await pool.execute("SELECT id FROM bookings WHERE provider_id = ? AND status IN ('pending', 'accepted') LIMIT 1", [provider.id]);
  if (active) throw new AppError(409, 'Resolve pending and accepted bookings before changing certificates');
  const uploads = [];
  try {
    for (const file of files) uploads.push(await uploadCertificate(file));
    await withTransaction(async connection => {
      const locked = await requireProvider(userId, connection, true);
      await ensureCertificatesEditable(locked.id, connection);
      const certificates = await repository.certificates(locked.id, connection);
      if (certificates.length + uploads.length > 10) throw new AppError(422, 'A provider can store at most 10 certificates');
      for (let i = 0; i < uploads.length; i += 1) {
        const originalName = files[i].originalname.replace(/[\\/\x00-\x1f\x7f]/g, '_').slice(0, 255);
        await connection.execute('INSERT INTO provider_certificates (provider_id, url, public_id, original_name) VALUES (?, ?, ?, ?)', [locked.id, uploads[i].url, uploads[i].public_id, originalName]);
      }
      await connection.execute("UPDATE providers SET verification_status = 'pending', verification_notes = NULL, verified_by = NULL, verified_at = NULL WHERE id = ?", [locked.id]);
    });
  } catch (error) { await cleanUploads(uploads); throw error; }
  return mine(userId);
}
export async function deleteCertificate(userId, certificateId) {
  await withTransaction(async connection => {
    const provider = await requireProvider(userId, connection, true);
    await ensureCertificatesEditable(provider.id, connection);
    const [[certificate]] = await connection.execute('SELECT id, public_id FROM provider_certificates WHERE id = ? AND provider_id = ? FOR UPDATE', [certificateId, provider.id]);
    if (!certificate) throw new AppError(404, 'Certificate not found');
    await destroyCertificate(certificate.public_id);
    await connection.execute('DELETE FROM provider_certificates WHERE id = ?', [certificateId]);
    await connection.execute("UPDATE providers SET verification_status = 'pending', verification_notes = NULL, verified_by = NULL, verified_at = NULL WHERE id = ?", [provider.id]);
  });
}

async function ensureCertificatesEditable(providerId, connection) {
  const [[active]] = await connection.execute("SELECT id FROM bookings WHERE provider_id = ? AND status IN ('pending', 'accepted') LIMIT 1", [providerId]);
  if (active) throw new AppError(409, 'Resolve pending and accepted bookings before changing certificates');
}

export async function selectServices(userId, entries) {
  await withTransaction(async connection => {
    const provider = await requireProvider(userId, connection, true);
    const future = await repository.futureBookings(provider.id, connection);
    const ids = new Set(entries.map(entry => entry.serviceId));
    if (future.some(booking => !ids.has(booking.service_id))) throw new AppError(409, 'A service with upcoming bookings cannot be removed');
    for (const entry of entries) {
      const [[service]] = await connection.execute('SELECT id FROM services WHERE id = ? AND is_active = 1 FOR SHARE', [entry.serviceId]);
      if (!service) throw new AppError(422, `Service ${entry.serviceId} does not exist or is inactive`);
    }
    await connection.execute('DELETE FROM provider_services WHERE provider_id = ?', [provider.id]);
    for (const entry of entries) await connection.execute('INSERT INTO provider_services (provider_id, service_id, price) VALUES (?, ?, ?)', [provider.id, entry.serviceId, entry.price]);
  });
  const provider = await requireProvider(userId);
  return repository.services(provider.id);
}
function bookingCovered(booking, slots) {
  const start = new Date(booking.start_at.replace(' ', 'T') + 'Z');
  const end = new Date(booking.end_at.replace(' ', 'T') + 'Z');
  if (start.toISOString().slice(0, 10) !== end.toISOString().slice(0, 10)) return false;
  const startTime = start.toISOString().slice(11, 19);
  const endTime = end.toISOString().slice(11, 19);
  return slots.some(slot => slot.weekday === start.getUTCDay() && `${slot.startTime}:00` <= startTime && `${slot.endTime}:00` >= endTime);
}
export async function setAvailability(userId, slots) {
  await withTransaction(async connection => {
    const provider = await requireProvider(userId, connection, true);
    const future = await repository.futureBookings(provider.id, connection);
    if (future.some(booking => !bookingCovered(booking, slots))) throw new AppError(409, 'Availability must cover all upcoming pending and accepted bookings');
    await connection.execute('DELETE FROM provider_availability WHERE provider_id = ?', [provider.id]);
    for (const slot of slots) await connection.execute('INSERT INTO provider_availability (provider_id, weekday, start_time, end_time) VALUES (?, ?, ?, ?)', [provider.id, slot.weekday, slot.startTime, slot.endTime]);
  });
  const provider = await requireProvider(userId);
  return repository.availability(provider.id);
}
