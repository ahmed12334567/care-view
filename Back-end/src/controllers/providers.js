import * as service from '../services/providers.js';

export const list = async (req, res) => res.json({ success: true, data: await service.list(req.query) });
export const details = async (req, res) => res.json({ success: true, data: await service.details(Number(req.params.id)) });
export const mine = async (req, res) => res.json({ success: true, data: await service.mine(req.user.id) });
export const register = async (req, res) => res.status(201).json({ success: true, data: await service.register(req.user.id, req.body) });
export const updateProfile = async (req, res) => res.json({ success: true, data: await service.updateProfile(req.user.id, req.body) });
export const addCertificates = async (req, res) => res.status(201).json({ success: true, data: await service.addCertificates(req.user.id, req.files) });
export const deleteCertificate = async (req, res) => { await service.deleteCertificate(req.user.id, Number(req.params.certificateId)); res.json({ success: true, message: 'Certificate deleted' }); };
export const selectServices = async (req, res) => res.json({ success: true, data: await service.selectServices(req.user.id, req.body.services) });
export const setAvailability = async (req, res) => res.json({ success: true, data: await service.setAvailability(req.user.id, req.body.slots) });
