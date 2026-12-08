import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

const enabled = process.env.RUN_INTEGRATION === '1';

test('MySQL-backed authentication, provider, booking and review workflows', { skip: !enabled }, async (t) => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET ||= 'care-view-integration-test-only-secret-at-least-32-characters';
  await import('dotenv/config');
  assert.match(process.env.DB_NAME || '', /_test$/, 'Integration tests require an explicit database name ending in _test');
  const { pool } = await import('../../src/config/db.js');
  const { default: app } = await import('../../src/app.js');
  const { destroyCertificate } = await import('../../src/config/storage.js');
  const uploadedFiles = [];
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api`;
  const userIds = [];
  const serviceIds = [];
  const providerIds = [];
  const suffix = randomUUID();
  const password = 'CareView-test-password-123!';

  async function api(method, path, token, body) {
    const response = await fetch(`${base}${path}`, {
      method,
      headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const result = await response.json();
    return { status: response.status, body: result };
  }

  async function account(label) {
    const result = await api('POST', '/auth/register', null, { name: `Test ${label}`, email: `${label}-${suffix}@example.com`, password });
    assert.equal(result.status, 201, JSON.stringify(result.body));
    userIds.push(result.body.data.user.id);
    return { ...result.body.data, email: `${label}-${suffix}@example.com` };
  }

  const placeholders = ids => ids.map(() => '?').join(',');
  try {
    await pool.query('SELECT 1');
    const customer = await account('customer');
    const outsider = await account('outsider');
    const provider = await account('provider');
    const admin = await account('admin');
    await pool.execute("UPDATE users SET role = 'admin' WHERE id = ?", [admin.user.id]);

    let providerId;
    let serviceId;
    let bookingId;
    let bookingStart;

    await t.test('passwords are hashed, public registration cannot grant privileges, and profiles are protected', async () => {
      const [[stored]] = await pool.execute('SELECT password_hash FROM users WHERE id = ?', [customer.user.id]);
      assert.notEqual(stored.password_hash, password);
      assert.match(stored.password_hash, /^\$2[aby]\$/);
      assert.equal((await api('GET', '/admin/statistics', customer.token)).status, 403);
      assert.equal((await api('PATCH', '/users/me', customer.token, { role: 'admin' })).status, 422);
      assert.equal((await api('PATCH', '/users/me', customer.token, { villageId: 1, districtId: null, governorateId: null })).status, 422);
      const updated = await api('PATCH', '/users/me', customer.token, { name: 'Updated test customer' });
      assert.equal(updated.status, 200);
      assert.equal((await api('GET', '/users/me', outsider.token)).body.data.name, 'Test outsider');
      const escalated = await api('POST', '/auth/register', null, { name: 'Bad Role', email: `bad-${suffix}@example.com`, password, role: 'admin' });
      assert.equal(escalated.status, 422);
    });

    await t.test('provider onboarding, selected services, availability and admin verification work', async () => {
      const governorates = await api('GET', '/locations/governorates');
      assert.equal(governorates.status, 200);
      assert.ok(governorates.body.data.length > 0, 'Run db:init to load development locations');
      const [[location]] = await pool.execute('SELECT v.id AS villageId,d.id AS districtId,d.governorate_id AS governorateId FROM villages v JOIN districts d ON d.id = v.district_id ORDER BY v.id LIMIT 1');
      assert.ok(location);
      const districts = await api('GET', `/locations/districts?governorateId=${location.governorateId}`);
      assert.equal(districts.status, 200);
      assert.ok(districts.body.data.some(item => item.id === location.districtId));
      const villages = await api('GET', `/locations/villages?districtId=${location.districtId}`);
      assert.equal(villages.status, 200);
      assert.ok(villages.body.data.some(item => item.id === location.villageId));
      assert.equal((await api('PATCH', '/users/me', provider.token, location)).status, 200);
      const onboard = await api('POST', '/providers/register', provider.token, { bio: 'Qualified professional providing excellent home healthcare services.' });
      assert.equal(onboard.status, 201, JSON.stringify(onboard.body));
      const [[record]] = await pool.execute('SELECT id FROM providers WHERE user_id = ?', [provider.user.id]);
      providerId = record.id;
      providerIds.push(providerId);
      const created = await api('POST', '/services', admin.token, { name: `Integration care ${suffix}`, description: 'Test fixture', basePrice: 100, durationMinutes: 60 });
      assert.equal(created.status, 201, JSON.stringify(created.body));
      serviceId = created.body.data.id;
      serviceIds.push(serviceId);
      assert.equal((await api('POST', '/services', customer.token, { name: 'Denied', basePrice: 1, durationMinutes: 60 })).status, 403);
      const selected = await api('PUT', '/providers/me/services', provider.token, { services: [{ serviceId, price: 125 }] });
      assert.equal(selected.status, 200, JSON.stringify(selected.body));
      const slots = Array.from({ length: 7 }, (_, weekday) => ({ weekday, startTime: '00:00', endTime: '23:59' }));
      assert.equal((await api('PUT', '/providers/me/availability', provider.token, { slots })).status, 200);
      const overlap = await api('PUT', '/providers/me/availability', provider.token, { slots: [
        { weekday: 1, startTime: '10:00', endTime: '12:00' }, { weekday: 1, startTime: '11:00', endTime: '13:00' },
      ] });
      assert.equal(overlap.status, 422);
      const missingCertificate = await api('PATCH', `/admin/providers/${providerId}/verification`, admin.token, { status: 'approved' });
      assert.equal(missingCertificate.status, 409);
      const pdf = '%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF';
      const form = new FormData();
      form.append('certificates', new Blob([pdf], { type: 'application/pdf' }), 'test-certificate.pdf');
      form.append('certificates', new Blob([pdf], { type: 'application/pdf' }), 'temporary-certificate.pdf');
      const response = await fetch(`${base}/providers/me/certificates`, {
        method: 'POST', headers: { Authorization: `Bearer ${provider.token}` }, body: form,
      });
      const uploaded = await response.json();
      for (const certificate of uploaded.data?.certificates || []) {
        uploadedFiles.push(new URL(certificate.download_url, base).pathname.split('/').pop());
      }
      assert.equal(response.status, 201, JSON.stringify(uploaded));
      assert.equal(uploaded.data.certificates.length, 2);
      const certificate = uploaded.data.certificates[0];
      assert.match(certificate.download_url, /^\/uploads\/certificates\//);
      assert.equal(certificate.download_expires_in, 300);
      const download = await fetch(new URL(certificate.download_url, base));
      assert.equal(download.status, 200);
      assert.equal(await download.text(), pdf);
      const temporary = uploaded.data.certificates[1];
      assert.equal((await api('DELETE', `/providers/me/certificates/${temporary.id}`, provider.token)).status, 200);
      assert.equal((await fetch(new URL(temporary.download_url, base))).status, 404);
      const verified = await api('PATCH', `/admin/providers/${providerId}/verification`, admin.token, { status: 'approved', notes: 'Integration fixture checked' });
      assert.equal(verified.status, 200, JSON.stringify(verified.body));
      const inspected = await api('GET', `/admin/providers/${providerId}`, admin.token);
      assert.equal(inspected.status, 200, JSON.stringify(inspected.body));
      assert.equal(inspected.body.data.certificates.length, 1);
      assert.match(inspected.body.data.certificates[0].url, /^\/uploads\/certificates\//);
      assert.equal(inspected.body.data.certificates[0].expiresIn, 300);
      assert.equal((await fetch(new URL(inspected.body.data.certificates[0].url, base))).status, 200);
      const publicProfile = await api('GET', `/providers/${providerId}`);
      assert.equal(publicProfile.status, 200);
      assert.equal(publicProfile.body.data.certificates, undefined);
      const filtered = await api('GET', `/providers?governorateId=${location.governorateId}&districtId=${location.districtId}&villageId=${location.villageId}&serviceId=${serviceId}`);
      assert.equal(filtered.status, 200);
      assert.ok(filtered.body.data.items.some(item => item.id === providerId));
      for (const path of ['/admin/services?includeInactive=true', `/admin/services/${serviceId}`, '/admin/users?role=provider', '/admin/providers?status=approved']) {
        assert.equal((await api('GET', path, admin.token)).status, 200, path);
      }
    });

    await t.test('multipart rejects executable content before saving files', async () => {
      const form = new FormData();
      form.append('certificates', new Blob(['console.log("not a certificate")'], { type: 'application/javascript' }), 'bad.js');
      const response = await fetch(`${base}/providers/me/certificates`, { method: 'POST', headers: { Authorization: `Bearer ${provider.token}` }, body: form });
      assert.ok([400, 415, 422].includes(response.status), `Expected a file validation error, received ${response.status}`);
      const spoofed = new FormData();
      spoofed.append('certificates', new Blob(['console.log("spoofed pdf")'], { type: 'application/pdf' }), 'spoofed.pdf');
      const spoofResponse = await fetch(`${base}/providers/me/certificates`, { method: 'POST', headers: { Authorization: `Bearer ${provider.token}` }, body: spoofed });
      assert.equal(spoofResponse.status, 422);
    });

    await t.test('concurrent overlapping requests produce one reservation and one conflict', async () => {
      const start = new Date();
      start.setUTCDate(start.getUTCDate() + 2);
      start.setUTCHours(10, 0, 0, 0);
      bookingStart = start;
      const payload = { providerId, serviceId, startAt: start.toISOString(), address: 'Integration test address' };
      const results = await Promise.all([api('POST', '/bookings', customer.token, payload), api('POST', '/bookings', outsider.token, payload)]);
      assert.deepEqual(results.map(result => result.status).sort(), [201, 409], JSON.stringify(results));
      const winner = results.find(result => result.status === 201);
      bookingId = winner.body.data.id;
      const [[booking]] = await pool.execute('SELECT customer_id,price,TIMESTAMPDIFF(MINUTE,start_at,end_at) AS minutes FROM bookings WHERE id = ?', [bookingId]);
      assert.equal(booking.price, 125);
      assert.equal(booking.minutes, 60);
      // Continue the workflow using the actual owner, regardless of which request won.
      if (booking.customer_id !== customer.user.id) [customer.token, outsider.token] = [outsider.token, customer.token];
      const [[total]] = await pool.execute("SELECT COUNT(*) AS total FROM bookings WHERE provider_id = ? AND status IN ('pending','accepted')", [providerId]);
      assert.equal(Number(total.total), 1);
      assert.equal((await api('PUT', '/providers/me/availability', provider.token, { slots: [] })).status, 409);
      assert.equal((await api('PUT', '/providers/me/services', provider.token, { services: [] })).status, 409);
      assert.equal((await api('PATCH', `/admin/providers/${providerId}/verification`, admin.token, { status: 'rejected' })).status, 409);
      assert.equal((await api('PATCH', `/admin/users/${provider.user.id}/status`, admin.token, { isActive: false })).status, 409);
      assert.equal((await api('GET', '/admin/bookings?status=pending', admin.token)).status, 200);
    });

    await t.test('ownership, legal transitions, availability and review rules are enforced', async () => {
      assert.ok([403, 404].includes((await api('GET', `/bookings/${bookingId}`, outsider.token)).status));
      assert.equal((await api('PATCH', `/bookings/${bookingId}/accept`, customer.token, {})).status, 403);
      assert.equal((await api('POST', '/reviews', customer.token, { bookingId, rating: 5 })).status, 409);
      const accepted = await api('PATCH', `/bookings/${bookingId}/accept`, provider.token, {});
      assert.equal(accepted.status, 200, JSON.stringify(accepted.body));
      assert.equal((await api('PATCH', `/bookings/${bookingId}/complete`, provider.token, {})).status, 409);
      assert.equal((await api('PATCH', `/bookings/${bookingId}/reject`, provider.token, {})).status, 409);
      const midnight = new Date(bookingStart);
      midnight.setUTCHours(23, 30);
      assert.equal((await api('POST', '/bookings', customer.token, { providerId, serviceId, startAt: midnight.toISOString(), address: 'Test address' })).status, 422);
      // Advance this test fixture into the past to exercise completion without a real-time wait.
      await pool.execute('UPDATE bookings SET start_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 2 HOUR), end_at = DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR) WHERE id = ?', [bookingId]);
      assert.equal((await api('PATCH', `/bookings/${bookingId}/complete`, provider.token, {})).status, 200);
      const review = await api('POST', '/reviews', customer.token, { bookingId, rating: 5, comment: 'Excellent test service' });
      assert.equal(review.status, 201, JSON.stringify(review.body));
      assert.equal((await api('POST', '/reviews', customer.token, { bookingId, rating: 4 })).status, 409);
      const ratings = await api('GET', `/reviews/provider/${providerId}`);
      assert.equal(ratings.status, 200);
      const [[aggregate]] = await pool.execute('SELECT AVG(rating) AS average, COUNT(*) AS total FROM reviews WHERE provider_id = ?', [providerId]);
      assert.equal(Number(aggregate.average), 5);
      assert.equal(Number(aggregate.total), 1);
      assert.equal((await api('GET', '/bookings?status=completed', customer.token)).status, 200);
    });

    await t.test('cancel/reject release reservations and adjacent intervals are allowed', async () => {
      const create = offset => api('POST', '/bookings', customer.token, { providerId, serviceId, startAt: new Date(bookingStart.getTime() + offset * 3600000).toISOString(), address: 'Integration address' });
      const first = await create(3);
      const adjacent = await create(4);
      assert.equal(first.status, 201, JSON.stringify(first.body));
      assert.equal(adjacent.status, 201, JSON.stringify(adjacent.body));
      assert.equal((await api('PATCH', `/bookings/${first.body.data.id}/cancel`, customer.token, { reason: 'Changed plans' })).status, 200);
      assert.equal((await api('PATCH', `/bookings/${adjacent.body.data.id}/reject`, provider.token, {})).status, 200);
      const replacement = await create(3);
      assert.equal(replacement.status, 201);
      assert.equal((await api('PATCH', `/bookings/${replacement.body.data.id}/cancel`, customer.token, {})).status, 200);
    });

    await t.test('notifications are private and support individual/all read actions', async () => {
      const created = await api('POST', '/notifications', admin.token, { userId: outsider.user.id, type: 'test', title: 'Test', message: 'Integration notification' });
      assert.equal(created.status, 201, JSON.stringify(created.body));
      const [[notification]] = await pool.execute('SELECT id FROM notifications WHERE user_id = ? AND type = ? ORDER BY id DESC LIMIT 1', [outsider.user.id, 'test']);
      // Tokens may have been swapped above; obtain a fresh token for a known account.
      const known = await api('POST', '/auth/login', null, { email: outsider.email, password });
      const other = await api('POST', '/auth/login', null, { email: customer.email, password });
      assert.ok([403, 404].includes((await api('PATCH', `/notifications/${notification.id}/read`, other.body.data.token, {})).status));
      assert.equal((await api('PATCH', `/notifications/${notification.id}/read`, known.body.data.token, {})).status, 200);
      assert.equal((await api('PATCH', '/notifications/read-all', known.body.data.token, {})).status, 200);
      assert.equal((await api('GET', '/notifications?unreadOnly=true', known.body.data.token)).status, 200);
    });

    await t.test('logout revokes only its session and account deactivation blocks existing JWTs', async () => {
      const login = await api('POST', '/auth/login', null, { email: provider.email, password });
      assert.equal(login.status, 200);
      assert.equal((await api('POST', '/auth/logout', login.body.data.token, {})).status, 200);
      assert.equal((await api('GET', '/users/me', login.body.data.token)).status, 401);
      assert.equal((await api('GET', '/users/me', provider.token)).status, 200);
      const activeSession = await api('POST', '/auth/login', null, { email: outsider.email, password });
      assert.equal(activeSession.status, 200);
      assert.equal((await api('PATCH', `/admin/users/${outsider.user.id}/status`, admin.token, { isActive: false })).status, 200);
      assert.equal((await api('GET', '/users/me', activeSession.body.data.token)).status, 401);
      const known = await api('POST', '/auth/login', null, { email: outsider.email, password });
      assert.equal(known.status, 401);
      assert.equal((await api('GET', '/admin/statistics', admin.token)).status, 200);
    });

    await t.test('service updates/deactivation keep history and account deletion anonymizes personal fields', async () => {
      const edited = await api('PATCH', `/services/${serviceId}`, admin.token, { description: 'Updated integration description', basePrice: 150 });
      assert.equal(edited.status, 200, JSON.stringify(edited.body));
      assert.equal(edited.body.data.base_price, 150);
      assert.equal((await api('DELETE', `/services/${serviceId}`, admin.token)).status, 200);
      assert.equal((await api('GET', `/services/${serviceId}`)).status, 404);
      const privateService = await api('GET', `/admin/services/${serviceId}`, admin.token);
      assert.equal(privateService.status, 200);
      assert.equal(Number(privateService.body.data.is_active), 0);
      const [[historic]] = await pool.execute('SELECT price FROM bookings WHERE id = ?', [bookingId]);
      assert.equal(historic.price, 125);

      const disposable = await account('disposable');
      assert.equal((await api('DELETE', '/users/me', disposable.token, { password: 'incorrect-password' })).status, 401);
      assert.equal((await api('DELETE', '/users/me', disposable.token, { password })).status, 200);
      assert.equal((await api('GET', '/users/me', disposable.token)).status, 401);
      assert.equal((await api('POST', '/auth/login', null, { email: disposable.email, password })).status, 401);
      const [[deleted]] = await pool.execute('SELECT name,email,phone,is_active,deleted_at FROM users WHERE id = ?', [disposable.user.id]);
      assert.equal(deleted.name, 'Deleted user');
      assert.notEqual(deleted.email, disposable.email);
      assert.equal(deleted.phone, null);
      assert.equal(Number(deleted.is_active), 0);
      assert.ok(deleted.deleted_at);
    });
  } finally {
    await Promise.all(uploadedFiles.map(filename => destroyCertificate(filename)));
    // Only remove IDs created by this run; no TRUNCATE, DROP or broad table deletion.
    if (userIds.length) {
      const marks = placeholders(userIds);
      await pool.execute(`DELETE FROM notifications WHERE user_id IN (${marks})`, userIds);
      await pool.execute(`DELETE FROM reviews WHERE customer_id IN (${marks})`, userIds);
      await pool.execute(`DELETE FROM bookings WHERE customer_id IN (${marks})`, userIds);
      if (providerIds.length) {
        const providers = placeholders(providerIds);
        for (const table of ['provider_certificates', 'provider_availability', 'provider_services']) {
          await pool.execute(`DELETE FROM ${table} WHERE provider_id IN (${providers})`, providerIds);
        }
        await pool.execute(`DELETE FROM providers WHERE id IN (${providers})`, providerIds);
      }
      await pool.execute(`DELETE FROM auth_sessions WHERE user_id IN (${marks})`, userIds);
      await pool.execute(`DELETE FROM users WHERE id IN (${marks})`, userIds);
    }
    if (serviceIds.length) await pool.execute(`DELETE FROM services WHERE id IN (${placeholders(serviceIds)})`, serviceIds);
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
    await pool.end();
  }
});
