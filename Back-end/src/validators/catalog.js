import { body, param, query } from 'express-validator';

export function normalizeServiceBody(req, _res, next) {
  if (req.body && typeof req.body === 'object' && !Array.isArray(req.body)) {
    if (req.body.name === undefined && req.body.title !== undefined) req.body.name = req.body.title;
    if (req.body.basePrice === undefined && req.body.price !== undefined) req.body.basePrice = req.body.price;
    if (req.body.durationMinutes === undefined && req.body.duration_minutes !== undefined) req.body.durationMinutes = req.body.duration_minutes;
    if (req.body.providerId === undefined && req.body.provider_id !== undefined) req.body.providerId = req.body.provider_id;
    if (req.body.providerName === undefined && req.body.provider_name !== undefined) req.body.providerName = req.body.provider_name;
    if (Array.isArray(req.body.availability)) {
      req.body.availability = req.body.availability.map(slot => (
        slot && typeof slot === 'object'
          ? {
              weekday: slot.weekday ?? slot.day_of_week,
              startTime: slot.startTime ?? slot.start_time,
              endTime: slot.endTime ?? slot.end_time,
            }
          : slot
      ));
    }
  }
  next();
}

export const serviceId = [param('id').isInt({ min: 1 }).toInt()];
export const serviceList = [
  query('page').optional().isInt({ min: 1 }),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('q').optional().isString().trim().isLength({ max: 120 }),
  query('category').optional().isString().trim().isLength({ max: 120 }),
];
const fields = (optional) => [
  normalizeServiceBody,
  (optional ? body('name').optional() : body('name')).isString().trim().isLength({ min: 2, max: 120 }),
  body('category').optional({ values: 'null' }).isString().bail().trim().isLength({ min: 1, max: 120 }),
  body('providerName').optional({ values: 'null' }).isString().bail().trim().isLength({ min: 2, max: 120 }),
  body('providerId').optional({ values: 'null' }).isInt({ min: 1 }).toInt(),
  body('description').optional().isString().trim().isLength({ max: 5000 }),
  (optional ? body('basePrice').optional() : body('basePrice')).isFloat({ min: 0, max: 999999.99 }).toFloat(),
  (optional ? body('durationMinutes').optional() : body('durationMinutes')).isInt({ min: 15, max: 720 }).toInt(),
  body('isActive').optional().isBoolean({ strict: true }),
  body('availability').optional().isArray({ max: 28 }),
  body('availability.*.weekday').isInt({ min: 0, max: 6 }).toInt(),
  body('availability.*.startTime').isString().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('availability.*.endTime').isString().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('availability').optional().custom(slots => {
    if (!Array.isArray(slots)) return false;
    const sorted = [...slots].sort((a, b) => a.weekday - b.weekday || String(a.startTime).localeCompare(String(b.startTime)));
    return sorted.every((slot, i) => slot.startTime < slot.endTime && (!i || slot.weekday !== sorted[i - 1].weekday || slot.startTime >= sorted[i - 1].endTime));
  }).withMessage('Availability must contain valid, non-overlapping intervals within one UTC day'),
];
export const createService = fields(false);
export const updateService = [
  ...serviceId,
  ...fields(true),
  body().custom(value => ['name', 'category', 'providerName', 'providerId', 'description', 'basePrice', 'durationMinutes', 'isActive', 'availability'].some(key => value[key] !== undefined)).withMessage('Provide at least one service field'),
];
