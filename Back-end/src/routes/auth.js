import { Router } from 'express';
import * as controller from '../controllers/auth.js';
import { registerRules, loginRules } from '../validators/auth.js';
import { validate } from '../middleware/validate.js';
import { authenticate } from '../middleware/auth.js';
import { rateLimit } from '../middleware/rateLimit.js';
import asyncHandler from '../utils/asyncHandler.js';

const router = Router();
const loginLimit = rateLimit();
router.post('/register', loginLimit, registerRules, validate, asyncHandler(controller.register));
router.post('/login', loginLimit, loginRules, validate, asyncHandler(controller.login));
router.post('/logout', authenticate, asyncHandler(controller.logout));
export default router;
