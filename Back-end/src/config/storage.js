import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import jwt from 'jsonwebtoken';
import { env } from './env.js';
import AppError from '../utils/AppError.js';

const certificateDirectory = fileURLToPath(new URL('../../uploads/certificates/', import.meta.url));
const extensions = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['application/pdf', 'pdf']]);
const filenamePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.(jpg|png|pdf)$/i;
const downloadAudience = 'care-view-certificate-download';

function certificatePath(filename) {
  if (typeof filename !== 'string' || !filenamePattern.test(filename)) throw new AppError(404, 'Certificate not found');
  return join(certificateDirectory, filename);
}

export async function uploadCertificate(file) {
  const extension = extensions.get(file.mimetype);
  if (!extension) throw new AppError(422, 'Only JPEG, PNG, and PDF certificates are supported');
  const filename = `${randomUUID()}.${extension}`;
  const path = certificatePath(filename);
  await mkdir(certificateDirectory, { recursive: true });
  try {
    await writeFile(path, file.buffer, { flag: 'wx', mode: 0o600 });
  } catch (error) {
    // A failed write may leave a partial file, before the service can track it for cleanup.
    if (error.code !== 'EEXIST') await rm(path, { force: true }).catch(() => {});
    throw error;
  }
  return { url: `/uploads/certificates/${filename}`, public_id: filename };
}

export async function destroyCertificate(publicId) {
  await rm(certificatePath(publicId), { force: true });
}

export function certificateDownloadUrl(publicId) {
  const token = jwt.sign({ filename: publicId }, env.jwtSecret, {
    algorithm: 'HS256', issuer: 'care-view', audience: downloadAudience, expiresIn: 300,
  });
  return `/uploads/certificates/${encodeURIComponent(publicId)}?token=${encodeURIComponent(token)}`;
}

export function certificateDownloadPath(filename, token) {
  if (typeof token !== 'string') throw new AppError(403, 'Invalid or expired certificate download link');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, {
      algorithms: ['HS256'], issuer: 'care-view', audience: downloadAudience,
    });
  } catch {
    throw new AppError(403, 'Invalid or expired certificate download link');
  }
  if (payload.filename !== filename) throw new AppError(403, 'Invalid or expired certificate download link');
  return certificatePath(filename);
}
