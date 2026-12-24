import { Router } from 'express';
import { param } from 'express-validator';
import * as controller from '../controllers/certificates.js';
import { authenticate } from '../middleware/auth.js';
import { userCertificateUpload, validateCertificateFiles } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
const certificateId = [param('id').isInt({ min: 1 }).toInt()];

router.use(authenticate);
router.get('/', asyncHandler(controller.list));
router.post('/', userCertificateUpload, validateCertificateFiles, asyncHandler(controller.create));
router.delete('/:id', certificateId, validate, asyncHandler(controller.remove));

export default router;
