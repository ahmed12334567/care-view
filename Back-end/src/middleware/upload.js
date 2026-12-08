import multer from 'multer';
import AppError from '../utils/AppError.js';

const mimeTypes = new Set(['image/jpeg', 'image/png', 'application/pdf']);
export const certificateUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 3, fields: 0, parts: 3 },
  fileFilter(_req, file, callback) {
    if (!mimeTypes.has(file.mimetype)) return callback(new AppError(422, 'Only JPEG, PNG, and PDF certificates are supported'));
    callback(null, true);
  },
}).array('certificates', 3);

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
