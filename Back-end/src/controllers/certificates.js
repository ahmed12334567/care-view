import * as service from '../services/certificates.js';

export const list = async (req, res) => res.json({ success: true, data: await service.list(req.user) });
export const create = async (req, res) => res.status(201).json({ success: true, data: await service.create(req.user, req.files, req.body) });
export const remove = async (req, res) => res.json({ success: true, data: await service.remove(req.user, Number(req.params.id)) });
