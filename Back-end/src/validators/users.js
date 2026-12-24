import { body } from 'express-validator';
import { allowedFields, locationRules, passwordRule } from './auth.js';

const emptyStringToNull = value => (typeof value === 'string' && value.trim() === '' ? null : value);

export const updateProfileRules = [
  allowedFields(['name', 'email', 'phone', 'bio', 'governorateId', 'districtId', 'villageId']),
  body().custom(value => Object.keys(value || {}).length > 0).withMessage('Provide at least one profile field'),
  body('name').optional().isString().bail().trim().isLength({ min: 2, max: 120 }),
  body('email').optional().isString().bail().trim().isEmail().isLength({ max: 254 }).toLowerCase(),
  body('phone').customSanitizer(emptyStringToNull).optional({ values: 'null' }).isString().bail().trim().isLength({ min: 3, max: 30 }).matches(/^[+\d()\-\s]+$/),
  body('bio').customSanitizer(emptyStringToNull).optional({ values: 'null' }).isString().bail().trim().isLength({ max: 5000 }),
  ...locationRules()
];
export const deleteAccountRules = [allowedFields(['password']), passwordRule('password')];
