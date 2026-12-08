import { body, param } from 'express-validator';
export const providerId = [param('providerId').isInt({ min: 1 }).toInt()];
export const createReview = [body('bookingId').isInt({ min: 1 }).toInt(), body('rating').isInt({ min: 1, max: 5 }).toInt(), body('comment').optional().isString().bail().trim().isLength({ max: 2000 })];
