import * as service from '../services/reviews.js';
import asyncHandler from '../utils/asyncHandler.js';
export const create = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await service.create(req.user, req.body) }));
export const list = asyncHandler(async (req, res) => res.json({ success: true, data: await service.list(Number(req.params.providerId), req.query) }));
