import { query } from 'express-validator';

export const districts = [query('governorateId').isInt({ min: 1 }).toInt()];
export const villages = [query('districtId').isInt({ min: 1 }).toInt()];
