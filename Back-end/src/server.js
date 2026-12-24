import app from './app.js';
import { env } from './config/env.js';
import { pool } from './config/db.js';
import { ensureSchema, ensureDefaultServiceProviders } from './config/ensureSchema.js';

let server;
let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log(`Stopping (${signal})`);
  const timeout = setTimeout(() => process.exit(1), 10000);
  timeout.unref();
  try {
    if (server) await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
    await pool.end();
    clearTimeout(timeout);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
try {
  await pool.execute('SELECT id FROM users LIMIT 1');
  await ensureSchema();
  await ensureDefaultServiceProviders();
  server = app.listen(env.port, () => console.log(`Care View API listening on port ${server.address().port}`));
  server.on('error', error => { console.error(error.message); process.exitCode = 1; void shutdown('server error'); });
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
} catch (error) {
  console.error(`Startup failed: ${error.message}`);
  await pool.end();
  process.exitCode = 1;
}
