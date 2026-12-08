import { body, param, query } from 'express-validator';
export const notificationId = [param('id').isInt({ min: 1 }).toInt()];
export const notificationList = [query('unreadOnly').optional().isIn(['true', 'false'])];
export const createNotification = [
  body('userId').isInt({ min: 1 }).toInt(),
  body('type').isString().bail().trim().isLength({ min: 1, max: 50 }),
  body('title').isString().bail().trim().isLength({ min: 1, max: 200 }),
  body('message').isString().bail().trim().isLength({ min: 1, max: 1000 })
];
