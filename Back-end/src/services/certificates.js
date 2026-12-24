import { withTransaction } from '../config/db.js';
import * as repository from '../repositories/certificates.js';
import { uploadCertificate, destroyCertificate } from '../config/storage.js';
import AppError from '../utils/AppError.js';

async function cleanUploads(uploads) {
  const results = await Promise.allSettled(uploads.map(upload => destroyCertificate(upload.public_id)));
  if (results.some(result => result.status === 'rejected')) console.error('Certificate upload cleanup failed');
}

export async function list(actor) {
  return repository.listCertificates(actor);
}

export async function create(actor, files, body = {}) {
  const existingCount = await repository.countUserCertificates(actor.id);
  if (existingCount + files.length > 20) {
    throw new AppError(422, 'A user can store at most 20 certificates');
  }

  const rawTitle = typeof body.title === 'string' ? body.title.trim().slice(0, 255) : '';
  const uploads = [];
  const createdIds = [];

  try {
    for (const file of files) {
      uploads.push(await uploadCertificate(file));
    }

    await withTransaction(async connection => {
      const count = await repository.countUserCertificates(actor.id, connection);
      if (count + uploads.length > 20) {
        throw new AppError(422, 'A user can store at most 20 certificates');
      }
      for (let i = 0; i < uploads.length; i += 1) {
        const file = files[i];
        const originalName = (file.originalname || 'certificate.pdf').replace(/[\\/\x00-\x1f\x7f]/g, '_').slice(0, 255);
        const title = rawTitle || originalName.replace(/\.[^.]+$/, '') || originalName;
        const id = await repository.insertCertificate(connection, {
          userId: actor.id,
          title,
          url: uploads[i].url,
          publicId: uploads[i].public_id,
          originalName,
          fileSizeBytes: file.size || file.buffer?.length || 0,
        });
        createdIds.push(id);
      }
    });
  } catch (error) {
    await cleanUploads(uploads);
    throw error;
  }

  const created = await Promise.all(createdIds.map(id => repository.findCertificate(id)));
  return created.length === 1 ? created[0] : created;
}

export async function remove(actor, id) {
  return withTransaction(async connection => {
    const cert = await repository.findCertificateRaw(id, connection, true);
    if (!cert || (actor.role !== 'admin' && cert.user_id !== actor.id)) {
      throw new AppError(404, 'Certificate not found');
    }
    await destroyCertificate(cert.public_id);
    await repository.deleteCertificateRow(connection, id);
    return { deleted: true, id };
  });
}
