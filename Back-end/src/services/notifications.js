import { withTransaction } from '../config/db.js';
import * as repository from '../repositories/notifications.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

export async function list(userId, query) {
  const unpaginated = query.page === undefined && query.limit === undefined;
  const paging = unpaginated ? { page: 1, limit: 100, offset: 0 } : getPagination(query);
  const result = await repository.listNotifications(userId, { ...paging, unreadOnly: query.unreadOnly === 'true' });
  if (unpaginated) return result.items;
  return { ...paginated(result.items, result.total, paging.page, paging.limit), unread: result.unread };
}
export async function markRead(userId, id) {
  const notification = await repository.readNotification(userId, id);
  if (!notification) throw new AppError(404, 'Notification not found');
  return notification;
}
export async function markAllRead(userId) {
  return { updated: await repository.readAllNotifications(userId) };
}
export async function create(body) {
  return withTransaction(async connection => {
    const [[user]] = await connection.execute('SELECT id FROM users WHERE id = ? AND is_active = 1 AND deleted_at IS NULL FOR UPDATE', [body.userId]);
    if (!user) throw new AppError(404, 'Active user not found');
    const id = await repository.createNotification(connection, { userId: body.userId, type: body.type, title: body.title, message: body.message });
    const [[notification]] = await connection.execute('SELECT * FROM notifications WHERE id = ?', [id]);
    return repository.formatNotification(notification);
  });
}
