import mysql from 'mysql2/promise';
import { readFile } from 'node:fs/promises';
import { env } from '../src/config/env.js';
import { ensureSchema } from '../src/config/ensureSchema.js';

const connection = await mysql.createConnection({
  host: env.dbHost, port: env.dbPort, user: env.dbUser, password: env.dbPassword,
  charset: 'utf8mb4', multipleStatements: false,
  ssl: env.dbSsl, allowPublicKeyRetrieval: env.dbAllowPublicKeyRetrieval
});
try {
  // Database identifiers cannot be bound. env.js validates this identifier strictly.
  await connection.query(`CREATE DATABASE IF NOT EXISTS \`${env.dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connection.changeUser({ database: env.dbName });
  await connection.query("SET time_zone = '+00:00'");
  const schemaSql = await readFile(new URL('../schema.sql', import.meta.url), 'utf8');
  for (const statement of schemaSql.split(';').map(value => value.trim()).filter(Boolean)) {
    await connection.query(statement);
  }
  await ensureSchema(connection, env.dbName);
  const seedSql = await readFile(new URL('../seed.sql', import.meta.url), 'utf8');
  for (const statement of seedSql.split(';').map(value => value.trim()).filter(Boolean)) {
    await connection.query(statement);
  }
  console.log(`Initialized ${env.dbName} with schema and sample data`);
} finally {
  await connection.end();
}
