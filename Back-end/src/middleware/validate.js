import { validationResult } from 'express-validator';
import AppError from '../utils/AppError.js';

export function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return next(new AppError(422, 'Validation failed', result.array().map(error => ({
      field: error.path || error.type,
      message: error.msg
    }))));
  }
  next();
}
