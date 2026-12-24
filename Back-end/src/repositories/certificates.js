import { pool } from '../config/db.js';
import { toIsoUtc } from '../utils/date.js';
import { certificateDownloadUrl } from '../config/storage.js';

function formatCertificate(row) {
  if (!row) return row;
  return {
    id: row.id,
    title: row.title,
    file_name: row.original_name,
    file_size_bytes: Number(row.file_size_bytes || 0),
    owner_id: row.user_id,
    owner_name: row.owner_name,
    uploaded_at: toIsoUtc(row.created_at),
    url: certificateDownloadUrl(row.public_id),
    expires_in_seconds: 300,
  };
}

export async function listCertificates(actor, executor = pool) {
  const isAdmin = actor.role === 'admin';
  const [rows] = await executor.execute(
    `SELECT c.id, c.user_id, c.title, c.public_id, c.original_name, c.file_size_bytes, c.created_at, u.name AS owner_name
     FROM certificates c
     JOIN users u ON u.id = c.user_id
     ${isAdmin ? '' : 'WHERE c.user_id = ?'}
     ORDER BY c.created_at DESC, c.id DESC`,
    isAdmin ? [] : [actor.id]
  );
  return rows.map(formatCertificate);
}

export async function findCertificate(id, executor = pool, lock = false) {
  const [[row]] = await executor.execute(
    `SELECT c.id, c.user_id, c.title, c.public_id, c.original_name, c.file_size_bytes, c.created_at, u.name AS owner_name
     FROM certificates c
     JOIN users u ON u.id = c.user_id
     WHERE c.id = ?${lock ? ' FOR UPDATE' : ''}`,
    [id]
  );
  return formatCertificate(row);
}

export async function findCertificateRaw(id, executor = pool, lock = false) {
  const [[row]] = await executor.execute(
    `SELECT id, user_id, public_id FROM certificates WHERE id = ?${lock ? ' FOR UPDATE' : ''}`,
    [id]
  );
  return row;
}

export async function countUserCertificates(userId, executor = pool) {
  const [[{ total }]] = await executor.execute('SELECT COUNT(*) AS total FROM certificates WHERE user_id = ?', [userId]);
  return Number(total);
}

export async function insertCertificate(executor, data) {
  const [result] = await executor.execute(
    `INSERT INTO certificates (user_id, title, url, public_id, original_name, file_size_bytes)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.userId, data.title, data.url, data.publicId, data.originalName, data.fileSizeBytes]
  );
  return result.insertId;
}

export async function deleteCertificateRow(executor, id) {
  await executor.execute('DELETE FROM certificates WHERE id = ?', [id]);
}
