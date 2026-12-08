import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { after, before, test } from 'node:test';
import jwt from 'jsonwebtoken';

process.env.JWT_SECRET ||= 'care-view-test-only-secret-at-least-32-characters';
process.env.NODE_ENV = 'test';
const { default: app } = await import('../src/app.js');
const { env } = await import('../src/config/env.js');
const { uploadCertificate, destroyCertificate, certificateDownloadUrl, certificateDownloadPath } = await import('../src/config/storage.js');
let server;
let base;

before(async () => {
  server = app.listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});
after(async () => {
  server?.closeAllConnections();
  if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
});

test('JPEG, PNG and PDF certificates save locally, download byte-for-byte and delete', async t => {
  const fixtures = [
    ['image/jpeg', 'jpg', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16])],
    ['image/png', 'png', Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l9sAAAAASUVORK5CYII=', 'base64')],
    ['application/pdf', 'pdf', Buffer.from('%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n%%EOF')],
  ];
  for (const [mimetype, extension, buffer] of fixtures) {
    const uploaded = await uploadCertificate({ mimetype, buffer, originalname: '../../untrusted.exe' });
    t.after(() => destroyCertificate(uploaded.public_id));
    assert.ok(uploaded.url.endsWith(`.${extension}`));
    const link = certificateDownloadUrl(uploaded.public_id);
    assert.deepEqual(await readFile(new URL(`../uploads/certificates/${uploaded.public_id}`, import.meta.url)), buffer);
    const response = await fetch(new URL(link, base));
    assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), buffer);
    assert.equal(response.headers.get('content-type'), mimetype);
    assert.equal(response.headers.get('cache-control'), 'private, no-store');
    assert.match(response.headers.get('content-disposition'), /^attachment;/);
    await destroyCertificate(uploaded.public_id);
    assert.equal((await fetch(new URL(link, base))).status, 404);
    await destroyCertificate(uploaded.public_id);
  }
});

test('certificate downloads reject missing, forged, expired and unrelated tokens', async t => {
  const uploaded = await uploadCertificate({ mimetype: 'application/pdf', buffer: Buffer.from('%PDF-test') });
  t.after(() => destroyCertificate(uploaded.public_id));
  const path = uploaded.url;
  assert.equal((await fetch(new URL(path, base))).status, 403);
  assert.equal((await fetch(new URL(`${path}?token=forged`, base))).status, 403);
  const sign = (filename, audience, expiresIn) => jwt.sign({ filename }, env.jwtSecret, {
    algorithm: 'HS256', issuer: 'care-view', audience, expiresIn,
  });
  for (const token of [
    sign(uploaded.public_id, 'care-view-certificate-download', -1),
    sign(uploaded.public_id, 'care-view-web', 300),
    sign(`${randomUUID()}.pdf`, 'care-view-certificate-download', 300),
  ]) {
    assert.equal((await fetch(new URL(`${path}?token=${encodeURIComponent(token)}`, base))).status, 403);
  }
  const token = new URL(certificateDownloadUrl(uploaded.public_id), base).searchParams.get('token');
  assert.equal((await fetch(`${base}/api/users/me`, { headers: { Authorization: `Bearer ${token}` } })).status, 401);
  for (const filename of ['../.env', '..\\.env', '/etc/passwd', `${randomUUID()}.js`]) {
    const unsafeToken = sign(filename, 'care-view-certificate-download', 300);
    assert.throws(() => certificateDownloadPath(filename, unsafeToken), error => error.statusCode === 404);
    await assert.rejects(destroyCertificate(filename), error => error.statusCode === 404);
  }
});

test('unsupported storage MIME types are rejected', async () => {
  await assert.rejects(uploadCertificate({ mimetype: 'application/javascript', buffer: Buffer.from('bad') }), error => error.statusCode === 422);
});
