import { body, param, query } from 'express-validator';
export const userList = [query('role').optional().isIn(['user', 'provider', 'admin']), query('isActive').optional().isIn(['true', 'false']), query('search').optional().isString().bail().trim().isLength({ max: 120 })];
export const providerList = [query('status').optional().isIn(['pending', 'approved', 'rejected'])];
export const resourceId = [param('id').isInt({ min: 1 }).toInt()];
export const userStatus = [...resourceId, body('isActive').isBoolean({ strict: true })];
export const providerVerification = [...resourceId, body('status').isIn(['approved', 'rejected']), body('notes').optional().isString().bail().trim().isLength({ max: 1000 })];
