import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { findAuthenticatedUser } from '../repositories/auth.js';
import asyncHandler from '../utils/asyncHandler.js';
import AppError from '../utils/AppError.js';

export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.get('Authorization') || '';
  const match = /^Bearer ([^\s]+)$/i.exec(header);
  if (!match) throw new AppError(401, 'A Bearer token is required');
  let payload;
  try {
    payload = jwt.verify(match[1], env.jwtSecret, {
      algorithms: ['HS256'], issuer: 'care-view', audience: 'care-view-web'
    });
  } catch {
    throw new AppError(401, 'Invalid or expired token');
  }
  if (!payload || typeof payload !== 'object' || !/^[1-9]\d*$/.test(payload.sub || '') ||
      !/^[0-9a-f-]{36}$/i.test(payload.jti || '')) throw new AppError(401, 'Invalid token');
  const user = await findAuthenticatedUser(payload.jti, Number(payload.sub));
  if (!user) throw new AppError(401, 'This session is no longer active');
  req.user = user;
  req.sessionId = payload.jti;
  next();
});

export function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) return next(new AppError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(new AppError(403, 'You do not have permission for this action'));
    next();
  };
}
