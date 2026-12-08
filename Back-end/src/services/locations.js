import * as repository from '../repositories/locations.js';
import AppError from '../utils/AppError.js';

export const governorates = () => repository.governorates();
export async function districts(governorateId) {
  if (!await repository.exists('governorates', governorateId)) throw new AppError(404, 'Governorate not found');
  return repository.districts(governorateId);
}
export async function villages(districtId) {
  if (!await repository.exists('districts', districtId)) throw new AppError(404, 'District not found');
  return repository.villages(districtId);
}
