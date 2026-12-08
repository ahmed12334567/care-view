import * as repository from '../repositories/catalog.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

export async function list(query, user) {
  const pagination = getPagination(query);
  const result = await repository.listServices(pagination, user?.role === 'admin' && query.includeInactive === 'true');
  return paginated(result.items, result.total, pagination.page, pagination.limit);
}
export async function details(id, user) {
  const service = await repository.findService(id, user?.role === 'admin');
  if (!service) throw new AppError(404, 'Service not found');
  return service;
}
export async function create(data) {
  const id = await repository.insertService({ ...data, description: data.description ?? '', isActive: data.isActive ?? true });
  return repository.findService(id, true);
}
export async function update(id, data) {
  const current = await details(id, { role: 'admin' });
  await repository.updateService(id, {
    name: data.name ?? current.name,
    description: data.description ?? current.description,
    basePrice: data.basePrice ?? current.base_price,
    durationMinutes: data.durationMinutes ?? current.duration_minutes,
    isActive: data.isActive ?? Boolean(current.is_active),
  });
  return repository.findService(id, true);
}
export async function remove(id) {
  await details(id, { role: 'admin' });
  await repository.deactivateService(id);
}
