import { pool } from '../config/db.js';
import { toIsoUtc } from '../utils/date.js';

const serviceSelect = `
  SELECT
    s.id, s.name, s.category, s.provider_name, s.default_provider_id,
    s.description, s.base_price, s.duration_minutes, s.is_active,
    s.created_at, s.updated_at,
    COALESCE(CASE WHEN dp_user.id IS NOT NULL THEN dp.id END, ap.provider_id) AS resolved_provider_id,
    COALESCE(dp_user.name, ap_user.name, s.provider_name) AS resolved_provider_name,
    COALESCE(CASE WHEN dp_user.id IS NOT NULL THEN dp.bio END, ap_prov.bio) AS resolved_provider_bio,
    COALESCE(CASE WHEN dp_user.id IS NOT NULL THEN dp_user.governorate_id END, ap_user.governorate_id) AS resolved_governorate_id,
    COALESCE(dp_gov.name, ap_gov.name) AS resolved_governorate_name,
    COALESCE(dp_dist.name, ap_dist.name) AS resolved_district_name,
    COALESCE(ps_price.price, s.base_price) AS resolved_price,
    COALESCE(rev.rating_avg, 0) AS rating_avg,
    COALESCE(rev.reviews_count, 0) AS reviews_count
  FROM services s
  LEFT JOIN providers dp ON dp.id = s.default_provider_id AND dp.verification_status = 'approved'
  LEFT JOIN users dp_user ON dp_user.id = dp.user_id AND dp_user.is_active = 1 AND dp_user.deleted_at IS NULL
  LEFT JOIN governorates dp_gov ON dp_gov.id = dp_user.governorate_id
  LEFT JOIN districts dp_dist ON dp_dist.id = dp_user.district_id
  LEFT JOIN (
    SELECT ps.service_id, MIN(ps.provider_id) AS provider_id
    FROM provider_services ps
    JOIN providers p ON p.id = ps.provider_id
    JOIN users u ON u.id = p.user_id
    WHERE p.verification_status = 'approved' AND u.is_active = 1 AND u.deleted_at IS NULL
    GROUP BY ps.service_id
  ) ap ON ap.service_id = s.id AND dp_user.id IS NULL
  LEFT JOIN providers ap_prov ON ap_prov.id = ap.provider_id
  LEFT JOIN users ap_user ON ap_user.id = ap_prov.user_id
  LEFT JOIN governorates ap_gov ON ap_gov.id = ap_user.governorate_id
  LEFT JOIN districts ap_dist ON ap_dist.id = ap_user.district_id
  LEFT JOIN provider_services ps_price ON ps_price.service_id = s.id AND ps_price.provider_id = COALESCE(CASE WHEN dp_user.id IS NOT NULL THEN dp.id END, ap.provider_id)
  LEFT JOIN (
    SELECT b.service_id, ROUND(AVG(r.rating), 2) AS rating_avg, COUNT(*) AS reviews_count
    FROM reviews r
    JOIN bookings b ON b.id = r.booking_id
    GROUP BY b.service_id
  ) rev ON rev.service_id = s.id
`;

function formatService(row, availability = []) {
  if (!row) return row;
  return {
    id: row.id,
    name: row.name,
    title: row.name,
    category: row.category || 'خدمات الرعاية',
    provider_id: row.resolved_provider_id ?? null,
    provider_name: row.resolved_provider_name || 'مقدم خدمة معتمد',
    provider_bio: row.resolved_provider_bio ?? '',
    governorate_id: row.resolved_governorate_id ?? null,
    governorate_name: row.resolved_governorate_name ?? null,
    district_name: row.resolved_district_name ?? null,
    description: row.description ?? '',
    base_price: Number(row.base_price),
    price: Number(row.resolved_price ?? row.base_price),
    duration_minutes: Number(row.duration_minutes),
    rating_avg: Number(row.rating_avg || 0),
    reviews_count: Number(row.reviews_count || 0),
    availability,
    is_active: row.is_active,
    created_at: toIsoUtc(row.created_at),
    updated_at: toIsoUtc(row.updated_at),
  };
}

async function availabilityMap(providerIds, executor = pool) {
  const uniqueIds = [...new Set(providerIds.filter(Boolean))];
  const map = new Map();
  if (!uniqueIds.length) return map;
  const placeholders = uniqueIds.map(() => '?').join(',');
  const [rows] = await executor.execute(
    `SELECT provider_id, weekday, start_time, end_time
     FROM provider_availability
     WHERE provider_id IN (${placeholders})
     ORDER BY weekday, start_time`,
    uniqueIds
  );
  for (const row of rows) {
    if (!map.has(row.provider_id)) map.set(row.provider_id, []);
    map.get(row.provider_id).push({
      day_of_week: row.weekday,
      weekday: row.weekday,
      start_time: String(row.start_time).slice(0, 5),
      end_time: String(row.end_time).slice(0, 5),
    });
  }
  return map;
}

export async function listServices({ limit, offset }, includeInactive = false, filters = {}) {
  const conditions = [];
  const params = [];
  if (!includeInactive) conditions.push('s.is_active = 1');
  if (filters.category && filters.category !== 'الكل') {
    conditions.push('s.category = ?');
    params.push(filters.category);
  }
  if (filters.q) {
    conditions.push("(s.name LIKE ? OR s.description LIKE ? OR COALESCE(dp_user.name, ap_user.name, s.provider_name, '') LIKE ?)");
    const term = `%${filters.q}%`;
    params.push(term, term, term);
  }
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const [rows] = await pool.execute(`${serviceSelect} ${where} ORDER BY s.id LIMIT ? OFFSET ?`, [...params, String(limit), String(offset)]);
  const countWhere = !includeInactive || filters.category || filters.q
    ? where
    : '';
  const countSql = filters.q
    ? `SELECT COUNT(*) AS total FROM services s
       LEFT JOIN providers dp ON dp.id = s.default_provider_id AND dp.verification_status = 'approved'
       LEFT JOIN users dp_user ON dp_user.id = dp.user_id AND dp_user.is_active = 1 AND dp_user.deleted_at IS NULL
       LEFT JOIN (SELECT ps.service_id, MIN(ps.provider_id) AS provider_id FROM provider_services ps JOIN providers p ON p.id = ps.provider_id JOIN users u ON u.id = p.user_id WHERE p.verification_status = 'approved' AND u.is_active = 1 AND u.deleted_at IS NULL GROUP BY ps.service_id) ap ON ap.service_id = s.id AND dp_user.id IS NULL
       LEFT JOIN providers ap_prov ON ap_prov.id = ap.provider_id
       LEFT JOIN users ap_user ON ap_user.id = ap_prov.user_id ${countWhere}`
    : `SELECT COUNT(*) AS total FROM services s ${countWhere}`;
  const [[{ total }]] = await pool.execute(countSql, params);
  const avail = await availabilityMap(rows.map(row => row.resolved_provider_id));
  return {
    items: rows.map(row => formatService(row, avail.get(row.resolved_provider_id) || [])),
    total,
  };
}

export async function findService(id, includeInactive = false, executor = pool) {
  const [[row]] = await executor.execute(
    `${serviceSelect} WHERE s.id = ? ${includeInactive ? '' : 'AND s.is_active = 1'}`,
    [id]
  );
  if (!row) return undefined;
  const avail = await availabilityMap([row.resolved_provider_id], executor);
  return formatService(row, avail.get(row.resolved_provider_id) || []);
}

export async function insertService(data, executor = pool) {
  const [result] = await executor.execute(
    `INSERT INTO services (name, category, provider_name, default_provider_id, description, base_price, duration_minutes, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.name,
      data.category ?? null,
      data.providerName ?? null,
      data.defaultProviderId ?? null,
      data.description,
      data.basePrice,
      data.durationMinutes,
      data.isActive ? 1 : 0,
    ]
  );
  return result.insertId;
}

export async function updateService(id, data, executor = pool) {
  await executor.execute(
    `UPDATE services
     SET name = ?, category = ?, provider_name = ?, default_provider_id = ?, description = ?, base_price = ?, duration_minutes = ?, is_active = ?
     WHERE id = ?`,
    [
      data.name,
      data.category ?? null,
      data.providerName ?? null,
      data.defaultProviderId ?? null,
      data.description,
      data.basePrice,
      data.durationMinutes,
      data.isActive ? 1 : 0,
      id,
    ]
  );
}

export async function deactivateService(id) {
  await pool.execute('UPDATE services SET is_active = 0 WHERE id = ?', [id]);
}
