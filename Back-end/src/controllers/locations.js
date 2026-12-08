import * as service from '../services/locations.js';

export const governorates = async (_req, res) => res.json({ success: true, data: await service.governorates() });
export const districts = async (req, res) => res.json({ success: true, data: await service.districts(Number(req.query.governorateId)) });
export const villages = async (req, res) => res.json({ success: true, data: await service.villages(Number(req.query.districtId)) });
