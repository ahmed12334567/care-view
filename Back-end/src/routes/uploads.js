import { Router } from 'express';
import { certificateDownloadPath } from '../config/storage.js';
import AppError from '../utils/AppError.js';

const router = Router();
router.get('/certificates/:filename', (req, res, next) => {
  const path = certificateDownloadPath(req.params.filename, req.query.token);
  res.set('Cache-Control', 'private, no-store');
  res.download(path, req.params.filename, { cacheControl: false, dotfiles: 'deny' }, error => {
    if (error) next(error.code === 'ENOENT' || error.status === 404 ? new AppError(404, 'Certificate not found') : error);
  });
});
export default router;
