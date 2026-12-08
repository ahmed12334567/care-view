import assert from 'node:assert/strict';
import { test } from 'node:test';
import asyncHandler from '../src/utils/asyncHandler.js';
import AppError from '../src/utils/AppError.js';
import { getPagination, paginated } from '../src/utils/pagination.js';

test('asyncHandler forwards the original rejection to Express', async () => {
  const expected = new Error('database unavailable');
  const forwarded = new Promise((resolve) => {
    asyncHandler(async () => { throw expected; })({}, {}, resolve);
  });
  assert.equal(await forwarded, expected);
});

test('AppError retains its HTTP status and public message', () => {
  const error = new AppError(403, 'Access denied');
  assert.ok(error instanceof Error);
  assert.equal(error.statusCode, 403);
  assert.equal(error.message, 'Access denied');
});

test('pagination computes offsets and rejects unbounded or invalid requests', () => {
  assert.deepEqual(getPagination({ page: '3', limit: '10' }), { page: 3, limit: 10, offset: 20 });
  assert.deepEqual(getPagination(), { page: 1, limit: 20, offset: 0 });
  for (const query of [{ page: '-1' }, { limit: '101' }, { page: '1 OR 1=1' }, { page: '1.5' }]) {
    assert.throws(() => getPagination(query), { statusCode: 422 });
  }
  assert.deepEqual(paginated([], '21', 3, 10).pagination, { page: 3, limit: 10, total: 21, pages: 3 });
});
