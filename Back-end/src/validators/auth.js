import { body } from 'express-validator';

const allowedFields = fields => body().custom(value => {
  if (!value || Array.isArray(value) || typeof value !== 'object') throw new Error('A JSON object is required');
  if (Object.keys(value).some(key => !fields.includes(key))) throw new Error('Unexpected request field');
  return true;
});
export const passwordRule = field => body(field).isString().withMessage('Password is required').bail()
  .isLength({ min: 8 }).withMessage('Password must have at least 8 characters')
  .custom(value => Buffer.byteLength(value, 'utf8') <= 72).withMessage('Password must not exceed 72 UTF-8 bytes');

export const locationRules = () => ['governorateId', 'districtId', 'villageId'].map(field =>
  body(field).optional({ values: 'null' }).isInt({ min: 1, max: 4294967295 }).withMessage('Location ID must be a positive integer').toInt()
);

const emptyStringToNull = value => (typeof value === 'string' && value.trim() === '' ? null : value);

export const registerRules = [
  allowedFields(['name', 'email', 'password', 'phone', 'bio', 'governorateId', 'districtId', 'villageId']),
  body('name').isString().bail().trim().isLength({ min: 2, max: 120 }),
  body('email').isString().bail().trim().isEmail().isLength({ max: 254 }).toLowerCase(),
  passwordRule('password'),
  body('phone').customSanitizer(emptyStringToNull).optional({ values: 'null' }).isString().bail().trim().isLength({ min: 3, max: 30 }).matches(/^[+\d()\-\s]+$/),
  body('bio').customSanitizer(emptyStringToNull).optional({ values: 'null' }).isString().bail().trim().isLength({ max: 5000 }),
  ...locationRules()
];
export const loginRules = [
  allowedFields(['email', 'password']),
  body('email').isString().bail().trim().isEmail().isLength({ max: 254 }).toLowerCase(),
  passwordRule('password')
];
export { allowedFields };
