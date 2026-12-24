import { randomUUID } from 'node:crypto';
import { pool, withTransaction } from './db.js';
import { env } from './env.js';

const DEFAULT_SERVICE_SEEDS = [
  {
    id: 1,
    name: 'تمريض منزلي',
    category: 'الرعاية التمريضية',
    providerName: 'ممرض قانوني / ماجد الشمري',
    providerEmail: 'seed-provider-1@careview.invalid',
  },
  {
    id: 2,
    name: 'علاج طبيعي',
    category: 'العلاج الطبيعي',
    providerName: 'أ. خالد العتيبي',
    providerEmail: 'seed-provider-2@careview.invalid',
  },
  {
    id: 3,
    name: 'رعاية كبار السن',
    category: 'رعاية كبار السن',
    providerName: 'د. نورة السالم',
    providerEmail: 'seed-provider-3@careview.invalid',
  },
];

async function columnExists(executor, dbName, tableName, columnName) {
  const [[row]] = await executor.execute(
    `SELECT 1 AS found FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND COLUMN_NAME = ? LIMIT 1`,
    [dbName, tableName, columnName]
  );
  return Boolean(row);
}

async function constraintExists(executor, dbName, tableName, constraintName) {
  const [[row]] = await executor.execute(
    `SELECT 1 AS found FROM INFORMATION_SCHEMA.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = ? LIMIT 1`,
    [dbName, tableName, constraintName]
  );
  return Boolean(row);
}

/**
 * Ensures additive columns and tables required by the Frontend integration exist
 * even if the database was initialized prior to integration updates.
 */
export async function ensureSchema(executor = pool, dbName = env.dbName) {
  if (!(await columnExists(executor, dbName, 'users', 'bio'))) {
    await executor.query('ALTER TABLE users ADD COLUMN bio TEXT NULL AFTER phone');
  }

  if (!(await columnExists(executor, dbName, 'services', 'category'))) {
    await executor.query('ALTER TABLE services ADD COLUMN category VARCHAR(120) NULL AFTER name');
  }

  if (!(await columnExists(executor, dbName, 'services', 'provider_name'))) {
    await executor.query('ALTER TABLE services ADD COLUMN provider_name VARCHAR(120) NULL AFTER category');
  }

  if (!(await columnExists(executor, dbName, 'services', 'default_provider_id'))) {
    await executor.query('ALTER TABLE services ADD COLUMN default_provider_id INT UNSIGNED NULL AFTER provider_name');
  }

  if (!(await constraintExists(executor, dbName, 'services', 'fk_service_default_provider'))) {
    await executor.query(
      'ALTER TABLE services ADD CONSTRAINT fk_service_default_provider FOREIGN KEY (default_provider_id) REFERENCES providers(id)'
    );
  }

  await executor.query(`
    CREATE TABLE IF NOT EXISTS certificates (
      id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
      user_id INT UNSIGNED NOT NULL,
      title VARCHAR(255) NOT NULL,
      url VARCHAR(2048) NOT NULL,
      public_id VARCHAR(255) NOT NULL,
      original_name VARCHAR(255) NOT NULL,
      file_size_bytes INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
      KEY idx_cert_user (user_id, created_at, id),
      CONSTRAINT fk_cert_user FOREIGN KEY (user_id) REFERENCES users(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);
}

async function hasApprovedServiceProvider(connection, serviceId) {
  const [[row]] = await connection.execute(
    `SELECT ps.provider_id
     FROM provider_services ps
     JOIN providers p ON p.id = ps.provider_id
     JOIN users u ON u.id = p.user_id
     WHERE ps.service_id = ?
       AND p.verification_status = 'approved'
       AND u.is_active = 1
       AND u.deleted_at IS NULL
     LIMIT 1`,
    [serviceId]
  );
  return Boolean(row);
}

async function ensureApprovedProvider(connection, { name, email }) {
  let userId;
  if (email) {
    await connection.execute(
      `INSERT IGNORE INTO users (name, email, password_hash, role, is_active)
       VALUES (?, ?, '!disabled!', 'provider', TRUE)`,
      [name, email]
    );
    const [[user]] = await connection.execute('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    userId = user.id;
  } else {
    const [[existing]] = await connection.execute(
      `SELECT p.id
       FROM providers p
       JOIN users u ON u.id = p.user_id
       WHERE u.name = ?
         AND p.verification_status = 'approved'
         AND u.is_active = 1
         AND u.deleted_at IS NULL
       ORDER BY p.id
       LIMIT 1`,
      [name]
    );
    if (existing) return existing.id;

    const generatedEmail = `provider-${randomUUID()}@managed.careview.invalid`;
    const [userRes] = await connection.execute(
      `INSERT INTO users (name, email, password_hash, role, is_active)
       VALUES (?, ?, '!disabled!', 'provider', TRUE)`,
      [name, generatedEmail]
    );
    userId = userRes.insertId;
  }

  await connection.execute(
    `INSERT IGNORE INTO providers (user_id, bio, verification_status, verified_at)
     VALUES (?, ?, 'approved', UTC_TIMESTAMP())`,
    [userId, `مقدم رعاية صحية منزلية معتمد: ${name}`]
  );
  const [[provider]] = await connection.execute('SELECT id FROM providers WHERE user_id = ? LIMIT 1', [userId]);

  const [[avail]] = await connection.execute(
    'SELECT id FROM provider_availability WHERE provider_id = ? LIMIT 1',
    [provider.id]
  );
  if (!avail) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      await connection.execute(
        `INSERT IGNORE INTO provider_availability (provider_id, weekday, start_time, end_time)
         VALUES (?, ?, '08:00:00', '22:00:00')`,
        [provider.id, weekday]
      );
    }
  }
  return provider.id;
}

async function linkServiceToProvider(connection, serviceId, providerId, price, metadata = {}) {
  await connection.execute(
    `UPDATE services
     SET category = COALESCE(category, ?),
         provider_name = COALESCE(provider_name, ?),
         default_provider_id = COALESCE(default_provider_id, ?)
     WHERE id = ?`,
    [metadata.category ?? null, metadata.providerName ?? null, providerId, serviceId]
  );
  await connection.execute(
    'INSERT IGNORE INTO provider_services (provider_id, service_id, price) VALUES (?, ?, ?)',
    [providerId, serviceId, price]
  );
}

/**
 * Backfills approved providers for default seeded services and legacy services
 * that specify a provider_name without a linked default_provider_id.
 */
export async function ensureDefaultServiceProviders() {
  return withTransaction(async connection => {
    for (const seed of DEFAULT_SERVICE_SEEDS) {
      const [[service]] = await connection.execute(
        'SELECT id, base_price, default_provider_id FROM services WHERE id = ? AND name = ? LIMIT 1',
        [seed.id, seed.name]
      );
      if (!service) continue;
      if (!service.default_provider_id && !(await hasApprovedServiceProvider(connection, service.id))) {
        const providerId = await ensureApprovedProvider(connection, {
          name: seed.providerName,
          email: seed.providerEmail,
        });
        await linkServiceToProvider(connection, service.id, providerId, service.base_price, {
          category: seed.category,
          providerName: seed.providerName,
        });
      }
    }

    const [orphanedServices] = await connection.execute(
      `SELECT s.id, s.provider_name, s.base_price
       FROM services s
       WHERE s.is_active = 1
         AND s.default_provider_id IS NULL
         AND s.provider_name IS NOT NULL
         AND TRIM(s.provider_name) <> ''
         AND NOT EXISTS (
           SELECT 1
           FROM provider_services ps
           JOIN providers p ON p.id = ps.provider_id
           JOIN users u ON u.id = p.user_id
           WHERE ps.service_id = s.id
             AND p.verification_status = 'approved'
             AND u.is_active = 1
             AND u.deleted_at IS NULL
         )`
    );
    for (const service of orphanedServices) {
      const providerId = await ensureApprovedProvider(connection, {
        name: service.provider_name.trim(),
        email: null,
      });
      await linkServiceToProvider(connection, service.id, providerId, service.base_price, {
        providerName: service.provider_name.trim(),
      });
    }
  });
}
