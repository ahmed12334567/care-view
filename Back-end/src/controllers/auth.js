import * as auth from '../services/auth.js';

export async function register(req, res) {
  res.status(201).json({ success: true, data: await auth.register(req.body) });
}
export async function login(req, res) {
  res.json({ success: true, data: await auth.login(req.body) });
}
export async function logout(req, res) {
  await auth.logout(req.user.id, req.sessionId);
  res.json({ success: true, message: 'Logged out successfully' });
}
