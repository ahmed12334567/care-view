import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as controller from '../controllers/reviews.js';
import * as validators from '../validators/reviews.js';
const router = Router();
router.get('/provider/:providerId', validators.providerId, validate, controller.list);
router.post('/', authenticate, validators.createReview, validate, controller.create);
export default router;
