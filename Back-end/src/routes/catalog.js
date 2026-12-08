import { Router } from 'express';
import * as controller from '../controllers/catalog.js';
import * as validators from '../validators/catalog.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.get('/', validators.serviceList, validate, asyncHandler(controller.list));
router.get('/:id', validators.serviceId, validate, asyncHandler(controller.details));
router.post('/', authenticate, authorize('admin'), validators.createService, validate, asyncHandler(controller.create));
router.patch('/:id', authenticate, authorize('admin'), validators.updateService, validate, asyncHandler(controller.update));
router.delete('/:id', authenticate, authorize('admin'), validators.serviceId, validate, asyncHandler(controller.remove));
export default router;
