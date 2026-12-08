import mysql from 'mysql2/promise';
import { env } from './env.js';

export const pool = mysql.createPool({
  host: env.dbHost,
  port: env.dbPort,
  database: env.dbName,
  user: env.dbUser,
  password: env.dbPassword,
  ssl: env.dbSsl,
  allowPublicKeyRetrieval: env.dbAllowPublicKeyRetrieval,
  connectionLimit: env.dbConnectionLimit,
  waitForConnections: true,
  queueLimit: 100,
  timezone: 'Z',
  dateStrings: true,
  decimalNumbers: true,
  charset: 'utf8mb4',
  multipleStatements: false,
  enableKeepAlive: true
});

pool.on('connection', connection => {
  connection.query("SET time_zone = '+00:00'");
});

export async function withTransaction(callback) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}
