import AppError from '../utils/AppError.js';

export async function validateLocation(executor, location) {
  const { governorateId = null, districtId = null, villageId = null } = location;
  if (districtId && !governorateId) throw new AppError(422, 'A district requires its governorate');
  if (villageId && !districtId) throw new AppError(422, 'A village requires its district');
  if (governorateId) {
    const [rows] = await executor.execute('SELECT id FROM governorates WHERE id = ?', [governorateId]);
    if (!rows.length) throw new AppError(422, 'Governorate does not exist');
  }
  if (districtId) {
    const [rows] = await executor.execute('SELECT id FROM districts WHERE id = ? AND governorate_id = ?', [districtId, governorateId]);
    if (!rows.length) throw new AppError(422, 'District does not belong to governorate');
  }
  if (villageId) {
    const [rows] = await executor.execute('SELECT id FROM villages WHERE id = ? AND district_id = ?', [villageId, districtId]);
    if (!rows.length) throw new AppError(422, 'Village does not belong to district');
  }
}
