import { pool, withTransaction } from '../config/db.js';
import * as repository from '../repositories/reviews.js';
import { createNotification } from '../repositories/notifications.js';
import AppError from '../utils/AppError.js';
import { getPagination, paginated } from '../utils/pagination.js';

export async function create(actor, body) {
  const [[initial]] = await pool.execute('SELECT customer_id, provider_id FROM bookings WHERE id = ?', [body.bookingId]);
  if (!initial || initial.customer_id !== actor.id) throw new AppError(404, 'Booking not found');
  return withTransaction(async connection => {
    const [[provider]] = await connection.execute('SELECT user_id FROM providers WHERE id = ? FOR UPDATE', [initial.provider_id]);
    if (!provider) throw new AppError(404, 'Provider not found');
    const [users] = await connection.execute('SELECT id, is_active, deleted_at FROM users WHERE id IN (?, ?) ORDER BY id FOR UPDATE', [actor.id, provider.user_id]);
    const customer = users.find(user => user.id === actor.id);
    if (!customer || !customer.is_active || customer.deleted_at) throw new AppError(401, 'Account is inactive');
    const [[booking]] = await connection.execute('SELECT * FROM bookings WHERE id = ? FOR UPDATE', [body.bookingId]);
    if (!booking || booking.customer_id !== actor.id) throw new AppError(404, 'Booking not found');
    if (booking.status !== 'completed') throw new AppError(409, 'Only completed bookings can be reviewed');
    const [[existing]] = await connection.execute('SELECT id FROM reviews WHERE booking_id = ?', [booking.id]);
    if (existing) throw new AppError(409, 'This booking has already been reviewed');
    const review = await repository.insertReview(connection, { bookingId: booking.id, customerId: actor.id, providerId: booking.provider_id, rating: body.rating, comment: body.comment });
    await createNotification(connection, { userId: provider.user_id, type: 'review_added', title: 'New review', message: 'A customer has reviewed your completed booking.', bookingId: booking.id });
    return review;
  });
}
export async function list(providerId, query) {
  const paging = getPagination(query);
  const result = await repository.providerReviews(providerId, paging);
  if (!result) throw new AppError(404, 'Provider not found');
  return { ...paginated(result.items, result.total, paging.page, paging.limit), averageRating: result.averageRating, reviewCount: result.total };
}
