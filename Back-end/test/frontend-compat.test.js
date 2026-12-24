import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, mock, test } from 'node:test';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET ||= 'care-view-test-only-secret-at-least-32-characters';
process.env.NODE_ENV = 'test';

const { default: app } = await import('../src/app.js');
const { env } = await import('../src/config/env.js');
const { pool } = await import('../src/config/db.js');
const { toIsoUtc } = await import('../src/utils/date.js');
const { destroyCertificate } = await import('../src/config/storage.js');

let server;
let base;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  mock.restoreAll();
  server?.closeAllConnections();
  if (server) await new Promise((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
});

function createSignedToken(userId = 10, jti = randomUUID()) {
  return {
    jti,
    token: jwt.sign({}, env.jwtSecret, {
      algorithm: 'HS256',
      subject: String(userId),
      jwtid: jti,
      issuer: 'care-view',
      audience: 'care-view-web',
      expiresIn: 3600,
    }),
  };
}

function makeMockConnection(handler) {
  return {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(sql, params = []) {
      return handler(sql, params);
    },
    async query(sql, params = []) {
      return handler(sql, params);
    },
  };
}

test('toIsoUtc formats MySQL UTC strings and Dates into Z-suffixed ISO strings', () => {
  assert.equal(toIsoUtc('2027-01-05 10:00:00'), '2027-01-05T10:00:00Z');
  assert.equal(toIsoUtc(new Date('2027-01-05T10:00:00.000Z')), '2027-01-05T10:00:00Z');
  assert.equal(toIsoUtc(null), null);
});

test('CORS allows Vite Frontend origin http://localhost:5173 and exposes required methods/headers', async () => {
  const preflight = await fetch(`${base}/api/services`, {
    method: 'OPTIONS',
    headers: {
      Origin: 'http://localhost:5173',
      'Access-Control-Request-Method': 'PATCH',
      'Access-Control-Request-Headers': 'Content-Type, Authorization',
    },
  });
  assert.ok([200, 204].includes(preflight.status));
  assert.equal(preflight.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  assert.match(preflight.headers.get('access-control-allow-methods') || '', /PATCH/);
  assert.match(preflight.headers.get('access-control-allow-headers') || '', /Authorization/i);
});

test('/api/certificates enforces authentication before database access', async () => {
  const res = await fetch(`${base}/api/certificates`);
  assert.equal(res.status, 401);
});

test('Frontend validators reject invalid inputs and allow Frontend-shaped fields prior to DB', async () => {
  const badPhone = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Test User', email: 'test@example.com', password: 'Password@123', phone: 'not-a-phone!' }),
  });
  assert.equal(badPhone.status, 422);

  const auth = createSignedToken(1);
  // Mock only session authentication so validators can be verified through Express.
  const execMock = mock.method(pool, 'execute', async (sql) => {
    if (sql.includes('FROM auth_sessions s')) {
      return [[{ id: 1, name: 'User', email: 'u@example.com', role: 'user' }]];
    }
    return [[]];
  });
  try {
    const escalated = await fetch(`${base}/api/users/me`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ role: 'admin' }),
    });
    assert.equal(escalated.status, 422);

    const badService = await fetch(`${base}/api/services`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${auth.token}` },
      body: JSON.stringify({ title: 'A', price: -5, duration_minutes: 5 }),
    });
    assert.equal(badService.status, 403);
  } finally {
    execMock.mock.restore();
  }
});

test('Mocked-DB Express contract: auth empty phone, profile bio, services, bookings, reviews, certificates, notifications', async (t) => {
  const userAuth = createSignedToken(10);
  const adminAuth = createSignedToken(1);
  const uploadedPublicIds = [];

  const usersById = new Map([
    [1, { id: 1, name: 'Admin User', email: 'admin@careview.local', phone: '+966500000001', bio: 'Admin bio', role: 'admin', governorate_id: null, district_id: null, village_id: null, is_active: 1, created_at: '2026-01-01 10:00:00', updated_at: '2026-01-01 10:00:00' }],
    [10, { id: 10, name: 'Ahmed', email: 'ahmed@careview.local', phone: null, bio: null, role: 'user', governorate_id: null, district_id: null, village_id: null, is_active: 1, created_at: '2026-01-01 10:00:00', updated_at: '2026-01-01 10:00:00' }],
  ]);
  const certRows = [];
  let nextCertId = 1;
  let nextServiceId = 200;
  let nextBookingId = 500;
  const servicesStore = [
    {
      id: 101,
      name: 'جلسة علاج طبيعي',
      category: 'العلاج الطبيعي',
      provider_name: 'أ. خالد العتيبي',
      default_provider_id: 11,
      description: 'وصف الخدمة',
      base_price: 250,
      duration_minutes: 60,
      is_active: 1,
      created_at: '2026-01-01 10:00:00',
      updated_at: '2026-01-01 10:00:00',
      resolved_provider_id: 11,
      resolved_provider_name: 'أ. خالد العتيبي',
      resolved_price: 250,
      rating_avg: 4.8,
      reviews_count: 12,
    },
  ];
  const bookingsStore = [
    {
      id: 500,
      customer_id: 10,
      provider_id: 11,
      service_id: 101,
      start_at: '2026-01-02 10:00:00',
      end_at: '2026-01-02 11:00:00',
      status: 'completed',
      price: 250,
      address: 'الرياض',
      notes: 'ملاحظة',
      cancel_reason: null,
      completed_at: '2026-01-02 11:00:00',
      created_at: '2026-01-01 10:00:00',
      updated_at: '2026-01-02 11:00:00',
      provider_user_id: 21,
      customer_name: 'Ahmed',
      customer_phone: null,
      provider_name: 'أ. خالد العتيبي',
      provider_phone: null,
      service_name: 'جلسة علاج طبيعي',
      duration_minutes: 60,
      review_id: null,
      review_rating: null,
      review_comment: null,
    },
  ];
  const notificationsStore = [
    {
      id: 701,
      user_id: 10,
      type: 'booking_created',
      title: 'حجز مؤكد',
      message: 'تم إنشاء الحجز بنجاح',
      data: null,
      is_read: 0,
      read_at: null,
      created_at: '2026-01-02 09:00:00',
    },
  ];

  const handleSql = async (sql, params = []) => {
    // Auth session lookup
    if (sql.includes('FROM auth_sessions s JOIN users u')) {
      const userId = Number(params[1]);
      const u = usersById.get(userId);
      return [u ? [{ id: u.id, name: u.name, email: u.email, role: u.role }] : []];
    }
    if (sql.includes('INSERT INTO auth_sessions')) return [{ insertId: 1 }];
    if (sql.includes('INSERT INTO users')) {
      if (sql.includes("role, is_active) VALUES (?, ?, '!disabled!'")) {
        return [{ insertId: 99 }];
      }
      const id = 11;
      usersById.set(id, {
        id,
        name: params[0],
        email: params[1],
        phone: params[3],
        bio: params[4],
        role: 'user',
        governorate_id: null,
        district_id: null,
        village_id: null,
        is_active: 1,
        created_at: '2026-12-24 10:00:00',
        updated_at: '2026-12-24 10:00:00',
      });
      return [{ insertId: id }];
    }
    if (sql.includes('FROM users WHERE id = ? AND deleted_at IS NULL')) {
      const u = usersById.get(Number(params[0]));
      return [u ? [u] : []];
    }
    if (sql.startsWith('UPDATE users SET name = ?, email = ?, phone = ?, bio = ?')) {
      const id = Number(params[7]);
      const u = usersById.get(id);
      Object.assign(u, { name: params[0], email: params[1], phone: params[2], bio: params[3] });
      return [{ affectedRows: 1 }];
    }

    // Services & providers
    if (sql.includes('FROM services s LEFT JOIN provider_services ps')) {
      const s = servicesStore.find((item) => item.id === Number(params[1]));
      return [s ? [{ price: s.base_price, duration_minutes: s.duration_minutes }] : []];
    }
    if (sql.includes('FROM services s') && sql.includes('ORDER BY s.id')) {
      return [servicesStore];
    }
    if (sql.includes('FROM services s') && sql.includes('WHERE s.id = ?')) {
      const svc = servicesStore.find((s) => s.id === Number(params[0]));
      return [svc ? [svc] : []];
    }
    if (sql.startsWith('SELECT COUNT(*) AS total FROM services')) {
      return [[{ total: servicesStore.length }]];
    }
    if (sql.includes('FROM provider_availability') && sql.includes('IN (')) {
      return [[{ provider_id: 11, weekday: 0, start_time: '09:00:00', end_time: '17:00:00' }]];
    }
    if (sql.includes('FROM providers p') && sql.includes('WHERE u.name = ?')) {
      return [[{ id: 11, name: params[0] }]];
    }
    if (sql.includes('INSERT INTO services')) {
      const id = ++nextServiceId;
      servicesStore.push({
        id,
        name: params[0],
        category: params[1],
        provider_name: params[2],
        default_provider_id: params[3],
        description: params[4],
        base_price: params[5],
        duration_minutes: params[6],
        is_active: params[7],
        created_at: '2026-12-24 10:00:00',
        updated_at: '2026-12-24 10:00:00',
        resolved_provider_id: params[3],
        resolved_provider_name: params[2],
        resolved_price: params[5],
        rating_avg: 0,
        reviews_count: 0,
      });
      return [{ insertId: id }];
    }
    if (sql.includes('INSERT INTO provider_services') || sql.includes('INSERT IGNORE INTO provider_availability')) {
      return [{ affectedRows: 1 }];
    }
    if (sql.includes('SELECT weekday, start_time, end_time FROM provider_availability')) {
      return [[]];
    }

    // Bookings
    if (sql.includes('SELECT id, duration_minutes, default_provider_id FROM services WHERE id = ?')) {
      const s = servicesStore.find((item) => item.id === Number(params[0]));
      return [s ? [{ id: s.id, duration_minutes: s.duration_minutes, default_provider_id: s.default_provider_id }] : []];
    }
    if (sql.includes('FROM providers p') && sql.includes('LEFT JOIN provider_services ps')) {
      return [[{ id: 11, user_id: 21 }]];
    }
    if (sql.includes('SELECT * FROM providers WHERE id = ? FOR UPDATE')) {
      return [[{ id: 11, user_id: 21, verification_status: 'approved' }]];
    }
    if (sql.includes('SELECT id, is_active, deleted_at FROM users WHERE id IN')) {
      return [[{ id: 10, is_active: 1, deleted_at: null }, { id: 21, is_active: 1, deleted_at: null }]];
    }
    if (sql.includes('SELECT * FROM bookings WHERE id = ? FOR UPDATE')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      return [b ? [b] : []];
    }
    if (sql.startsWith('UPDATE bookings SET status = ?')) {
      const b = bookingsStore.find((item) => item.id === Number(params[3]));
      if (b) {
        b.status = params[0];
        b.cancel_reason = params[1];
      }
      return [{ affectedRows: b ? 1 : 0 }];
    }
    if (sql.includes('SELECT id FROM provider_availability WHERE provider_id = ?')) {
      return [[{ id: 1 }]];
    }
    if (sql.includes('SELECT id FROM bookings WHERE (provider_id = ? OR customer_id = ?)')) {
      return [[]];
    }
    if (sql.includes('INSERT INTO bookings')) {
      const id = ++nextBookingId;
      bookingsStore.unshift({
        id,
        customer_id: params[0],
        provider_id: params[1],
        service_id: params[2],
        start_at: params[3],
        end_at: params[4],
        status: 'pending',
        price: params[5],
        address: params[6],
        notes: params[7],
        cancel_reason: null,
        completed_at: null,
        created_at: '2026-12-24 10:00:00',
        updated_at: '2026-12-24 10:00:00',
        provider_user_id: 21,
        customer_name: 'Ahmed',
        customer_phone: null,
        provider_name: 'أ. خالد العتيبي',
        provider_phone: null,
        service_name: 'جلسة علاج طبيعي',
        duration_minutes: 60,
        review_id: null,
        review_rating: null,
        review_comment: null,
      });
      return [{ insertId: id }];
    }
    if (sql.includes('FROM bookings b JOIN providers p') && sql.includes('WHERE b.id = ?')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      return [b ? [b] : []];
    }
    if (sql.includes('FROM bookings b JOIN providers p') && sql.includes('ORDER BY b.start_at DESC')) {
      return [bookingsStore];
    }
    if (sql.startsWith('SELECT COUNT(*) AS total FROM bookings')) {
      return [[{ total: bookingsStore.length }]];
    }

    // Reviews
    if (sql.includes('SELECT customer_id, provider_id FROM bookings WHERE id = ?')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      return [b ? [{ customer_id: b.customer_id, provider_id: b.provider_id }] : []];
    }
    if (sql.includes('SELECT user_id FROM providers WHERE id = ? FOR UPDATE')) {
      return [[{ user_id: 21 }]];
    }
    if (sql.includes('SELECT * FROM bookings WHERE id = ? FOR UPDATE')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      return [b ? [b] : []];
    }
    if (sql.includes('SELECT id FROM reviews WHERE booking_id = ?')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      return [b?.review_id ? [{ id: b.review_id }] : []];
    }
    if (sql.includes('INSERT INTO reviews')) {
      const b = bookingsStore.find((item) => item.id === Number(params[0]));
      b.review_id = 88;
      b.review_rating = params[3];
      b.review_comment = params[4];
      return [{ insertId: 88 }];
    }
    if (sql.includes('SELECT * FROM reviews WHERE id = ?')) {
      return [[{ id: 88, booking_id: 500, customer_id: 10, provider_id: 11, rating: 5, comment: 'ممتاز' }]];
    }

    // Certificates
    if (sql.includes('SELECT COUNT(*) AS total FROM certificates')) {
      return [[{ total: certRows.length }]];
    }
    if (sql.includes('INSERT INTO certificates')) {
      const id = nextCertId++;
      uploadedPublicIds.push(params[3]);
      certRows.unshift({
        id,
        user_id: params[0],
        title: params[1],
        url: params[2],
        public_id: params[3],
        original_name: params[4],
        file_size_bytes: params[5],
        created_at: '2026-12-24 12:00:00',
        owner_name: 'Ahmed',
      });
      return [{ insertId: id }];
    }
    if (sql.includes('FROM certificates c') && sql.includes('ORDER BY c.created_at DESC')) {
      return [certRows];
    }
    if (sql.includes('FROM certificates c') && sql.includes('WHERE c.id = ?')) {
      const c = certRows.find((item) => item.id === Number(params[0]));
      return [c ? [c] : []];
    }
    if (sql.includes('SELECT id, user_id, public_id FROM certificates WHERE id = ?')) {
      const c = certRows.find((item) => item.id === Number(params[0]));
      return [c ? [c] : []];
    }
    if (sql.includes('DELETE FROM certificates WHERE id = ?')) {
      const idx = certRows.findIndex((item) => item.id === Number(params[0]));
      if (idx !== -1) certRows.splice(idx, 1);
      return [{ affectedRows: 1 }];
    }

    // Notifications
    if (sql.includes('INSERT INTO notifications')) {
      return [{ insertId: 702 }];
    }
    if (sql.includes('SELECT * FROM notifications WHERE user_id = ?')) {
      return [notificationsStore];
    }
    if (sql.includes('SELECT COUNT(*) AS total FROM notifications')) {
      return [[{ total: notificationsStore.length }]];
    }
    if (sql.includes('SELECT COUNT(*) AS unread FROM notifications')) {
      return [[{ unread: notificationsStore.filter((n) => !n.is_read).length }]];
    }
    if (sql.includes('UPDATE notifications SET is_read = 1, read_at = COALESCE')) {
      const n = notificationsStore.find((item) => item.id === Number(params[0]));
      if (n) {
        n.is_read = 1;
        n.read_at = '2026-12-24 12:05:00';
      }
      return [{ affectedRows: n ? 1 : 0 }];
    }
    if (sql.includes('SELECT * FROM notifications WHERE id = ? AND user_id = ?')) {
      const n = notificationsStore.find((item) => item.id === Number(params[0]));
      return [n ? [n] : []];
    }
    if (sql.includes('UPDATE notifications SET is_read = 1, read_at = UTC_TIMESTAMP()')) {
      notificationsStore.forEach((n) => { n.is_read = 1; });
      return [{ affectedRows: notificationsStore.length }];
    }

    return [[]];
  };

  const execMock = mock.method(pool, 'execute', handleSql);
  const connMock = mock.method(pool, 'getConnection', async () => makeMockConnection(handleSql));
  t.after(async () => {
    execMock.mock.restore();
    connMock.mock.restore();
    await Promise.all(uploadedPublicIds.map((pid) => destroyCertificate(pid).catch(() => {})));
  });

  // 1. Register with empty phone string (as sent by AuthPage.jsx)
  const regRes = await fetch(`${base}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'New Patient', email: 'patient@careview.local', password: 'UserPass@2026', phone: '' }),
  });
  assert.equal(regRes.status, 201);
  const regJson = await regRes.json();
  assert.equal(regJson.success, true);
  assert.ok(regJson.data.token);
  assert.equal(regJson.data.user.phone, null);

  // 2. PATCH /api/users/me with { name, phone: "", bio } (as sent by ProfilePage.jsx)
  const profRes = await fetch(`${base}/api/users/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAuth.token}` },
    body: JSON.stringify({ name: 'Ahmed Updated', phone: '', bio: 'Updated user bio' }),
  });
  assert.equal(profRes.status, 200);
  const profJson = await profRes.json();
  assert.equal(profJson.data.name, 'Ahmed Updated');
  assert.equal(profJson.data.phone, null);
  assert.equal(profJson.data.bio, 'Updated user bio');

  // 3. GET /api/services returns Array (not { items, pagination }) with Frontend fields
  const svcListRes = await fetch(`${base}/api/services`);
  assert.equal(svcListRes.status, 200);
  const svcListJson = await svcListRes.json();
  assert.ok(Array.isArray(svcListJson.data));
  assert.equal(svcListJson.data[0].title, 'جلسة علاج طبيعي');
  assert.equal(svcListJson.data[0].category, 'العلاج الطبيعي');
  assert.equal(svcListJson.data[0].provider_name, 'أ. خالد العتيبي');
  assert.equal(svcListJson.data[0].price, 250);
  assert.equal(svcListJson.data[0].availability[0].day_of_week, 0);

  // 4. POST /api/services with Frontend AdminPage payload
  const svcCreateRes = await fetch(`${base}/api/services`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminAuth.token}` },
    body: JSON.stringify({
      title: 'جلسة تنفسية',
      category: 'العلاج الطبيعي',
      provider_name: 'د. عمر الزهراني',
      duration_minutes: 45,
      price: 190,
      description: 'رعاية تنفسية منزلية',
      availability: [{ day_of_week: 0, start_time: '09:00', end_time: '17:00' }],
    }),
  });
  assert.equal(svcCreateRes.status, 201);
  const svcCreateJson = await svcCreateRes.json();
  assert.equal(svcCreateJson.data.title, 'جلسة تنفسية');
  assert.equal(svcCreateJson.data.price, 190);

  // 5. POST /api/bookings with Frontend BookingModal payload { service_id, start_at, notes }
  const futureSunday = new Date();
  futureSunday.setUTCDate(futureSunday.getUTCDate() + ((7 - futureSunday.getUTCDay()) % 7 || 7));
  futureSunday.setUTCHours(10, 0, 0, 0);
  const bookCreateRes = await fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAuth.token}` },
    body: JSON.stringify({
      service_id: 101,
      start_at: futureSunday.toISOString().replace('.000Z', 'Z'),
      notes: 'يرجى الحضور في الموعد',
    }),
  });
  assert.equal(bookCreateRes.status, 201);
  const bookCreateJson = await bookCreateRes.json();
  assert.equal(bookCreateJson.data.service_title, 'جلسة علاج طبيعي');
  assert.equal(bookCreateJson.data.price_at_booking, 250);
  assert.match(bookCreateJson.data.start_at, /Z$/);

  // 6. GET /api/bookings returns Array with Frontend fields + UTC Z dates, and PATCH cancel works
  const bookListRes = await fetch(`${base}/api/bookings`, {
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(bookListRes.status, 200);
  const bookListJson = await bookListRes.json();
  assert.ok(Array.isArray(bookListJson.data));
  assert.equal(bookListJson.data[0].duration_minutes, 60);
  assert.match(bookListJson.data[0].start_at, /Z$/);

  const cancelRes = await fetch(`${base}/api/bookings/${bookCreateJson.data.id}/cancel`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(cancelRes.status, 200);
  const cancelJson = await cancelRes.json();
  assert.equal(cancelJson.data.status, 'cancelled');

  // 6b. Paginated query preserves { items, pagination } contract for API consumers
  const pagedSvcRes = await fetch(`${base}/api/services?page=1&limit=10`);
  assert.equal(pagedSvcRes.status, 200);
  const pagedSvcJson = await pagedSvcRes.json();
  assert.ok(Array.isArray(pagedSvcJson.data.items));
  assert.equal(pagedSvcJson.data.pagination.page, 1);

  // 7. POST /api/bookings/:id/review works for completed booking
  const reviewRes = await fetch(`${base}/api/bookings/500/review`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${userAuth.token}` },
    body: JSON.stringify({ rating: 5, comment: 'ممتاز' }),
  });
  assert.equal(reviewRes.status, 201);

  // 8. Certificates: POST /api/certificates (FormData with certificates + title), GET, download signed URL, DELETE
  const pdf = '%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF';
  const form = new FormData();
  form.append('certificates', new Blob([pdf], { type: 'application/pdf' }), 'medical-cert.pdf');
  form.append('title', 'شهادة صحية');
  const certPostRes = await fetch(`${base}/api/certificates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAuth.token}` },
    body: form,
  });
  assert.equal(certPostRes.status, 201);
  const certPostJson = await certPostRes.json();
  assert.equal(certPostJson.data.title, 'شهادة صحية');
  assert.equal(certPostJson.data.file_name, 'medical-cert.pdf');
  assert.match(certPostJson.data.url, /^\/uploads\/certificates\/.+\?token=/);
  assert.match(certPostJson.data.uploaded_at, /Z$/);

  const dlRes = await fetch(new URL(certPostJson.data.url, base));
  assert.equal(dlRes.status, 200);
  assert.equal(await dlRes.text(), pdf);

  const certListRes = await fetch(`${base}/api/certificates`, {
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(certListRes.status, 200);
  const certListJson = await certListRes.json();
  assert.ok(Array.isArray(certListJson.data));
  assert.equal(certListJson.data.length, 1);

  const certDelRes = await fetch(`${base}/api/certificates/${certPostJson.data.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(certDelRes.status, 200);
  assert.equal((await fetch(new URL(certPostJson.data.url, base))).status, 404);

  // 8b. Certificates also accept JPEG/PNG (including image/jpg alias) and reject spoofed bytes
  const jpgBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
  const jpgForm = new FormData();
  jpgForm.append('certificates', new Blob([jpgBytes], { type: 'image/jpg' }), 'license.jpg');
  jpgForm.append('title', 'صورة الترخيص');
  const jpgPostRes = await fetch(`${base}/api/certificates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAuth.token}` },
    body: jpgForm,
  });
  assert.equal(jpgPostRes.status, 201);
  const jpgPostJson = await jpgPostRes.json();
  assert.equal(jpgPostJson.data.title, 'صورة الترخيص');
  assert.equal(jpgPostJson.data.file_name, 'license.jpg');
  assert.match(jpgPostJson.data.url, /^\/uploads\/certificates\/.+\.jpg\?token=/);
  const jpgDl = await fetch(new URL(jpgPostJson.data.url, base));
  assert.equal(jpgDl.status, 200);
  assert.deepEqual(Buffer.from(await jpgDl.arrayBuffer()), jpgBytes);
  assert.equal((await fetch(`${base}/api/certificates/${jpgPostJson.data.id}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${userAuth.token}` },
  })).status, 200);

  const spoofOctetForm = new FormData();
  spoofOctetForm.append('certificates', new Blob(['not a pdf'], { type: 'application/octet-stream' }), 'spoof.pdf');
  const spoofOctetRes = await fetch(`${base}/api/certificates`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${userAuth.token}` },
    body: spoofOctetForm,
  });
  assert.equal(spoofOctetRes.status, 422);

  // 9. Notifications: GET array with body/read/Z, PATCH /:id/read, PATCH /read-all
  const notifListRes = await fetch(`${base}/api/notifications`, {
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(notifListRes.status, 200);
  const notifListJson = await notifListRes.json();
  assert.ok(Array.isArray(notifListJson.data));
  assert.equal(notifListJson.data[0].body, 'تم إنشاء الحجز بنجاح');
  assert.equal(notifListJson.data[0].read, false);
  assert.match(notifListJson.data[0].created_at, /Z$/);

  const notifReadRes = await fetch(`${base}/api/notifications/701/read`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(notifReadRes.status, 200);
  const notifReadJson = await notifReadRes.json();
  assert.equal(notifReadJson.data.read, true);

  const notifAllRes = await fetch(`${base}/api/notifications/read-all`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${userAuth.token}` },
  });
  assert.equal(notifAllRes.status, 200);
});
