import { body, param, query } from 'express-validator';

export const providerId = [param('id').isInt({ min: 1 }).toInt()];
export const certificateId = [param('certificateId').isInt({ min: 1 }).toInt()];
export const list = ['governorateId', 'districtId', 'villageId', 'serviceId'].map(key => query(key).optional().isInt({ min: 1 }).toInt()).concat([
  query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 }),
]);
export const profile = [body('bio').isString().trim().isLength({ min: 20, max: 5000 })];
export const services = [
  body('services').isArray({ max: 30 }),
  body('services.*.serviceId').isInt({ min: 1 }).toInt(),
  body('services.*.price').isFloat({ min: 0, max: 999999.99 }).toFloat(),
  body('services').custom(value => new Set(value.map(item => Number(item.serviceId))).size === value.length).withMessage('Services must not contain duplicate IDs'),
];
export const availability = [
  body('slots').isArray({ max: 28 }),
  body('slots.*.weekday').isInt({ min: 0, max: 6 }).toInt(),
  body('slots.*.startTime').isString().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('slots.*.endTime').isString().matches(/^([01]\d|2[0-3]):[0-5]\d$/),
  body('slots').custom(slots => {
    if (!Array.isArray(slots)) return false;
    const sorted = [...slots].sort((a, b) => a.weekday - b.weekday || String(a.startTime).localeCompare(String(b.startTime)));
    return sorted.every((slot, i) => slot.startTime < slot.endTime && (!i || slot.weekday !== sorted[i - 1].weekday || slot.startTime >= sorted[i - 1].endTime));
  }).withMessage('Availability must contain valid, non-overlapping intervals within one UTC day'),
];
