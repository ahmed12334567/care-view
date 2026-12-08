import { Router } from 'express';
import * as controller from '../controllers/providers.js';
import * as validators from '../validators/providers.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { certificateUpload, validateCertificateFiles } from '../middleware/upload.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.get('/', validators.list, validate, asyncHandler(controller.list));
router.post('/register', authenticate, authorize('user'), validators.profile, validate, asyncHandler(controller.register));
router.get('/me', authenticate, authorize('provider'), asyncHandler(controller.mine));
router.patch('/me', authenticate, authorize('provider'), validators.profile, validate, asyncHandler(controller.updateProfile));
router.post('/me/certificates', authenticate, authorize('provider'), certificateUpload, validateCertificateFiles, asyncHandler(controller.addCertificates));
router.delete('/me/certificates/:certificateId', authenticate, authorize('provider'), validators.certificateId, validate, asyncHandler(controller.deleteCertificate));
router.put('/me/services', authenticate, authorize('provider'), validators.services, validate, asyncHandler(controller.selectServices));
router.put('/me/availability', authenticate, authorize('provider'), validators.availability, validate, asyncHandler(controller.setAvailability));
router.get('/:id', validators.providerId, validate, asyncHandler(controller.details));
export default router;
