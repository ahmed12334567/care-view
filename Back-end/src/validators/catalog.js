import { body, param, query } from 'express-validator';

export const serviceId = [param('id').isInt({ min: 1 }).toInt()];
export const serviceList = [query('page').optional().isInt({ min: 1 }), query('limit').optional().isInt({ min: 1, max: 100 })];
const fields = (optional) => [
  (optional ? body('name').optional() : body('name')).isString().trim().isLength({ min: 2, max: 120 }),
  body('description').optional().isString().trim().isLength({ max: 5000 }),
  (optional ? body('basePrice').optional() : body('basePrice')).isFloat({ min: 0, max: 999999.99 }).toFloat(),
  (optional ? body('durationMinutes').optional() : body('durationMinutes')).isInt({ min: 15, max: 720 }).toInt(),
  body('isActive').optional().isBoolean({ strict: true }),
];
export const createService = fields(false);
export const updateService = [...serviceId, ...fields(true), body().custom(value => ['name', 'description', 'basePrice', 'durationMinutes', 'isActive'].some(key => value[key] !== undefined)).withMessage('Provide at least one service field')];
