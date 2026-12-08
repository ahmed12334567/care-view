import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

process.env.JWT_SECRET ||= 'care-view-test-only-secret-at-least-32-characters';
process.env.NODE_ENV = 'test';
const { default: app } = await import('../src/app.js');
let server;
let base;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections();
  if (server) await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
});

test('health is reachable and Helmet removes framework disclosure', async () => {
  const response = await fetch(`${base}/api/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { success: true, data: { status: 'ok' } });
  assert.equal(response.headers.get('x-powered-by'), null);
  assert.ok(response.headers.get('x-content-type-options'));
});

test('unknown routes use a JSON 404 response', async () => {
  const response = await fetch(`${base}/api/does-not-exist`);
  assert.equal(response.status, 404);
  assert.equal((await response.json()).success, false);
});

test('private endpoints reject missing and malformed credentials before database access', async () => {
  for (const path of ['/api/users/me', '/api/admin/statistics', '/api/bookings', '/api/notifications']) {
    const response = await fetch(`${base}${path}`);
    assert.equal(response.status, 401, path);
  }
  const response = await fetch(`${base}/api/users/me`, { headers: { Authorization: 'Bearer definitely-not-a-jwt' } });
  assert.equal(response.status, 401);
});

test('register/login reject invalid input before SQL is attempted', async () => {
  for (const path of ['/api/auth/register', '/api/auth/login']) {
    const response = await fetch(`${base}${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: '', email: 'invalid', password: '123' }),
    });
    assert.equal(response.status, 422, path);
    assert.equal((await response.json()).success, false);
  }
});

test('untrusted browser origins are rejected', async () => {
  const response = await fetch(`${base}/api/health`, { headers: { Origin: 'https://untrusted.invalid' } });
  assert.equal(response.status, 403);
});

test('malformed and oversized JSON are handled centrally', async () => {
  const malformed = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{',
  });
  assert.equal(malformed.status, 400);
  const oversized = await fetch(`${base}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: 'x'.repeat(110000) }),
  });
  assert.equal(oversized.status, 413);
});
