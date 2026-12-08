import AppError from './AppError.js';

export function getPagination(query = {}) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (!Number.isInteger(page) || page < 1 || page > 1000000 ||
      !Number.isInteger(limit) || limit < 1 || limit > 100) {
    throw new AppError(422, 'page must be a positive integer and limit must be between 1 and 100');
  }
  return { page, limit, offset: (page - 1) * limit };
}

export function paginated(items, total, page, limit) {
  return { items, pagination: { page, limit, total: Number(total), pages: Math.ceil(Number(total) / limit) } };
}
