import * as service from '../services/catalog.js';

export const list = async (req, res) => res.json({
  success: true,
  data: await service.list(req.query, req.user, { forcePaginated: req.baseUrl === '/api/admin' }),
});
export const details = async (req, res) => res.json({ success: true, data: await service.details(Number(req.params.id), req.user) });
export const create = async (req, res) => res.status(201).json({ success: true, data: await service.create(req.body) });
export const update = async (req, res) => res.json({ success: true, data: await service.update(Number(req.params.id), req.body) });
export const remove = async (req, res) => { await service.remove(Number(req.params.id)); res.json({ success: true, message: 'Service deactivated' }); };
