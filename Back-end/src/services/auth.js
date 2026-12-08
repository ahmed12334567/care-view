import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { withTransaction } from '../config/db.js';
import { env } from '../config/env.js';
import AppError from '../utils/AppError.js';
import { toSqlDate } from '../utils/date.js';
import { insertUser, findUserForLogin, findUserById } from '../repositories/users.js';
import { insertSession, revokeSession } from '../repositories/auth.js';
import { validateLocation } from './locationValidation.js';

async function createSession(executor, user) {
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + env.jwtTtlSeconds * 1000);
  const token = jwt.sign({}, env.jwtSecret, {
    algorithm: 'HS256', subject: String(user.id), jwtid: id,
    issuer: 'care-view', audience: 'care-view-web', expiresIn: env.jwtTtlSeconds
  });
  await insertSession(executor, { id, userId: user.id, expiresAt: toSqlDate(expiresAt) });
  return { user, token, expiresAt: expiresAt.toISOString() };
}

export async function register(data) {
  const hash = await bcrypt.hash(data.password, env.bcryptRounds);
  return withTransaction(async connection => {
    await validateLocation(connection, data);
    const id = await insertUser(connection, data, hash);
    const user = await findUserById(id, connection);
    return createSession(connection, user);
  });
}

export async function login({ email, password }) {
  const account = await findUserForLogin(email);
  if (!account || !account.is_active || !await bcrypt.compare(password, account.password_hash)) {
    throw new AppError(401, 'Invalid email or password');
  }
  return withTransaction(async connection => {
    const user = await findUserById(account.id, connection, true);
    if (!user || !user.is_active) throw new AppError(401, 'Invalid email or password');
    return createSession(connection, user);
  });
}

export async function logout(userId, sessionId) {
  await revokeSession(sessionId, userId);
}
