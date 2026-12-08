import * as service from '../services/admin.js';
import asyncHandler from '../utils/asyncHandler.js';
export const users = asyncHandler(async (req, res) => res.json({ success: true, data: await service.users(req.query) }));
export const providers = asyncHandler(async (req, res) => res.json({ success: true, data: await service.providers(req.query) }));
export const provider = asyncHandler(async (req, res) => res.json({ success: true, data: await service.provider(Number(req.params.id)) }));
export const setUserStatus = asyncHandler(async (req, res) => res.json({ success: true, data: await service.setUserStatus(req.user, Number(req.params.id), req.body.isActive) }));
export const verifyProvider = asyncHandler(async (req, res) => res.json({ success: true, data: await service.verifyProvider(req.user, Number(req.params.id), req.body) }));
export const statistics = asyncHandler(async (req, res) => res.json({ success: true, data: await service.statistics() }));
export const bookings = asyncHandler(async (req, res) => res.json({ success: true, data: await service.bookings(req.user, req.query) }));
