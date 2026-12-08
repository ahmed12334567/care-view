import { Router } from 'express';
import * as controller from '../controllers/locations.js';
import * as validators from '../validators/locations.js';
import { validate } from '../middleware/validate.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.get('/governorates', asyncHandler(controller.governorates));
router.get('/districts', validators.districts, validate, asyncHandler(controller.districts));
router.get('/villages', validators.villages, validate, asyncHandler(controller.villages));
export default router;
