import { Router } from 'express';
import * as controller from '../controllers/users.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { updateProfileRules, deleteAccountRules } from '../validators/users.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate);
router.get('/me', asyncHandler(controller.getProfile));
router.patch('/me', updateProfileRules, validate, asyncHandler(controller.updateProfile));
router.delete('/me', deleteAccountRules, validate, asyncHandler(controller.deleteAccount));
export default router;
