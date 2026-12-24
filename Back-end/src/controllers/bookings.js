import * as service from '../services/bookings.js';
import * as reviewService from '../services/reviews.js';
import asyncHandler from '../utils/asyncHandler.js';
export const create = asyncHandler(async (req, res) => res.status(201).json({ success: true, data: await service.create(req.user, req.body) }));
export const list = asyncHandler(async (req, res) => res.json({ success: true, data: await service.list(req.user, req.query) }));
export const get = asyncHandler(async (req, res) => res.json({ success: true, data: await service.get(req.user, Number(req.params.id)) }));
export const transition = action => asyncHandler(async (req, res) => res.json({ success: true, data: await service.transition(req.user, Number(req.params.id), action, req.body) }));
export const review = asyncHandler(async (req, res) => res.status(201).json({
  success: true,
  data: await reviewService.create(req.user, {
    bookingId: Number(req.params.id),
    rating: req.body.rating,
    comment: req.body.comment,
  }),
}));
