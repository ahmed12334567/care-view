import multer from 'multer';
import AppError from '../utils/AppError.js';

const mimeTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);
const mimeAliases = new Map([
  ['image/jpg', 'image/jpeg'],
  ['image/pjpeg', 'image/jpeg'],
  ['image/x-png', 'image/png'],
  ['application/x-pdf', 'application/pdf'],
]);
const extensionMimes = new Map([
  ['.jpg', 'image/jpeg'],
  ['.jpeg', 'image/jpeg'],
  ['.png', 'image/png'],
  ['.pdf', 'application/pdf'],
]);

function normalizeCertificateMime(file) {
  const raw = String(file.mimetype || '').toLowerCase().trim();
  if (mimeTypes.has(raw)) return raw;
  if (mimeAliases.has(raw)) return mimeAliases.get(raw);
  if (!raw || raw === 'application/octet-stream') {
    const extMatch = /\.(jpe?g|png|pdf)$/i.exec(file.originalname || '');
    if (extMatch) return extensionMimes.get(`.${extMatch[1].toLowerCase()}`) || raw;
  }
  return raw;
}

function createCertificateUpload({ fields = 0, parts = 3 } = {}) {
  return multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 5 * 1024 * 1024, files: 3, fields, parts },
    fileFilter(_req, file, callback) {
      const normalized = normalizeCertificateMime(file);
      if (!mimeTypes.has(normalized)) return callback(new AppError(422, 'Only JPEG, PNG, and PDF certificates are supported'));
      file.mimetype = normalized;
      callback(null, true);
    },
  }).array('certificates', 3);
}

export const certificateUpload = createCertificateUpload({ fields: 0, parts: 3 });
export const userCertificateUpload = createCertificateUpload({ fields: 5, parts: 8 });

export function validateCertificateFiles(req, _res, next) {
  if (!req.files?.length) return next(new AppError(422, 'Upload at least one certificate using the certificates field'));
  for (const file of req.files) {
    const data = file.buffer;
    const jpeg = data.length >= 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff;
    const png = data.length >= 8 && data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const pdf = data.length >= 5 && data.subarray(0, 5).toString('ascii') === '%PDF-';
    const valid = (file.mimetype === 'image/jpeg' && jpeg) || (file.mimetype === 'image/png' && png) || (file.mimetype === 'application/pdf' && pdf);
    if (!valid) return next(new AppError(422, 'Certificate contents do not match its declared file type'));
  }
  next();
}
