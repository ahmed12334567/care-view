import multer from 'multer';
import AppError from '../utils/AppError.js';
import { env } from '../config/env.js';

export function notFound(req, res, next) {
  next(new AppError(404, 'Endpoint not found'));
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  let status = error.statusCode || 500;
  let message = error.message || 'Internal server error';
  if (error instanceof multer.MulterError) {
    status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 422;
    message = error.code === 'LIMIT_FILE_SIZE' ? 'Each certificate must not exceed 5 MB' : error.message;
  } else if (error.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large';
  } else if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    status = 400;
    message = 'Invalid JSON body';
  } else if (error.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with these values already exists';
  } else if (error.code === 'ER_NO_REFERENCED_ROW_2') {
    status = 422;
    message = 'A referenced record does not exist';
  } else if (error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT') {
    status = 409;
    message = 'Concurrent change detected; retry the request';
  }
  if (status >= 500) {
    console.error(JSON.stringify({ message: error.message, code: error.code, path: req.path }));
    if (env.nodeEnv === 'production') message = 'Internal server error';
  }
  res.status(status).json({ success: false, message, ...(error.details ? { errors: error.details } : {}) });
}
