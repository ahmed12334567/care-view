import * as users from '../services/users.js';

export async function getProfile(req, res) {
  res.json({ success: true, data: await users.getProfile(req.user.id) });
}
export async function updateProfile(req, res) {
  res.json({ success: true, data: await users.updateProfile(req.user.id, req.body) });
}
export async function deleteAccount(req, res) {
  await users.deleteAccount(req.user.id, req.body.password);
  res.json({ success: true, message: 'Account deleted successfully' });
}
