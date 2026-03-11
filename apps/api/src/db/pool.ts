import sql from "mssql";
import { env } from "../config/env";

let pool: sql.ConnectionPool | null = null;

export async function getPool(): Promise<sql.ConnectionPool> {
  if (pool && pool.connected) return pool;

  const config: sql.config = {
    server: env.METRICS_DB_HOST,
    user: env.METRICS_DB_USER,
    password: env.METRICS_DB_PASSWORD,
    database: env.METRICS_DB_NAME,
    options: {
      encrypt: false,
      trustServerCertificate: true
    },
    requestTimeout: env.DB_REQUEST_TIMEOUT_MS
  };

  pool = await new sql.ConnectionPool(config).connect();
  return pool;
}

export async function closePool(): Promise<void> {
  if (pool) {
    await pool.close();
    pool = null;
  }
}