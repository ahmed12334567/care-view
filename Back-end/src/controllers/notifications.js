import * as service from '../services/notifications.js';
import asyncHandler from '../utils/asyncHandler.js';
export const list = asyncHandler(async (req, res) => res.json({ success: true, data: await service.list(req.user.id, req.query) }));
export const markRead = asyncHandler(async (req, res) => res.json({ success: true, data: await service.markRead(req.user.id, Number(req.params.id)) }));
export const markAllRead = asyncHandler(async (req, res) => res.json({ success: true, data: await service.markAllRead(req.user.id) }));
export const create = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await service.create(req.body) }));
