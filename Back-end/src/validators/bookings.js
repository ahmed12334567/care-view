import { body, param, query } from 'express-validator';
const statuses = ['pending', 'accepted', 'rejected', 'cancelled', 'completed'];
export const bookingId = [param('id').isInt({ min: 1 }).toInt()];
export const bookingHistory = [query('status').optional().isIn(statuses)];
export const createBooking = [
  body('providerId').isInt({ min: 1 }).toInt(),
  body('serviceId').isInt({ min: 1 }).toInt(),
  body('startAt').isString().bail().matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:\.000)?Z$/).withMessage('startAt must be UTC ISO-8601 aligned to a whole minute').bail().isISO8601({ strict: true, strictSeparator: true }),
  body('address').isString().bail().trim().isLength({ min: 3, max: 500 }),
  body('notes').optional().isString().bail().trim().isLength({ max: 2000 })
];
export const cancelBooking = [...bookingId, body('reason').optional().isString().bail().trim().isLength({ max: 1000 })];
