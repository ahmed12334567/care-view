import { body, param, query } from 'express-validator';

const statuses = ['pending', 'accepted', 'confirmed', 'rejected', 'cancelled', 'completed'];

export function normalizeBookingBody(req, _res, next) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (req.body.providerId === undefined && req.body.provider_id !== undefined) req.body.providerId = req.body.provider_id;
    if (req.body.serviceId === undefined && req.body.service_id !== undefined) req.body.serviceId = req.body.service_id;
    if (req.body.startAt === undefined && req.body.start_at !== undefined) req.body.startAt = req.body.start_at;
  }
  next();
}

export const bookingId = [param('id').isInt({ min: 1 }).toInt()];
export const bookingHistory = [
  query('status').optional().isIn(statuses),
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
];
export const createBooking = [
  normalizeBookingBody,
  body('providerId').optional({ values: 'null' }).isInt({ min: 1 }).toInt(),
  body('serviceId').isInt({ min: 1 }).toInt(),
  body('startAt').isString().bail().matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00(?:\.000)?Z$/).withMessage('startAt must be UTC ISO-8601 aligned to a whole minute').bail().isISO8601({ strict: true, strictSeparator: true }),
  body('address').optional({ values: 'null' }).isString().bail().trim().isLength({ min: 3, max: 500 }),
  body('notes').optional({ values: 'null' }).isString().bail().trim().isLength({ max: 2000 })
];
export const cancelBooking = [...bookingId, body('reason').optional({ values: 'null' }).isString().bail().trim().isLength({ max: 1000 })];
export const createBookingReview = [
  ...bookingId,
  body('rating').isInt({ min: 1, max: 5 }).toInt(),
  body('comment').optional({ values: 'null' }).isString().bail().trim().isLength({ max: 2000 }),
];
