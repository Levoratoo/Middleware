import * as dotenv from "dotenv";
import path from "path";

const localEnvPath = path.resolve(__dirname, "../../.env");
dotenv.config({ path: localEnvPath });
dotenv.config();

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required env var: ${name}`);
  }
  return value;
}

function parseIntEnv(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) return fallback;
  const value = Number(raw);
  if (Number.isNaN(value)) {
    throw new Error(`Invalid number for env var ${name}: ${raw}`);
  }
  return value;
}

function parseBoolEnv(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (!raw) return fallback;
  return ["1", "true", "yes", "y", "on"].includes(raw.toLowerCase());
}

export const env = {
  PORT: parseIntEnv("PORT", 3000),
  DB_REQUEST_TIMEOUT_MS: parseIntEnv("DB_REQUEST_TIMEOUT_MS", 15000),
  DEFAULT_LOOKBACK_DAYS: parseIntEnv("DEFAULT_LOOKBACK_DAYS", 30),
  MAX_LIMIT: parseIntEnv("MAX_LIMIT", 200),
  METRICS_DB_HOST: requireEnv("METRICS_DB_HOST"),
  METRICS_DB_USER: requireEnv("METRICS_DB_USER"),
  METRICS_DB_PASSWORD: requireEnv("METRICS_DB_PASSWORD"),
  METRICS_DB_NAME: requireEnv("METRICS_DB_NAME"),
  METRICS_DB_PK_COLUMN: process.env.METRICS_DB_PK_COLUMN || "",
  METRICS_ORDER_NUMBER_COLUMN: process.env.METRICS_ORDER_NUMBER_COLUMN || "",
  METRICS_XML_RETURN_COLUMN: process.env.METRICS_XML_RETURN_COLUMN || "",
  METRICS_XML_DATA_COLUMN: process.env.METRICS_XML_DATA_COLUMN || "",
  METRICS_ROWKEY_STRATEGY: (process.env.METRICS_ROWKEY_STRATEGY || "").toLowerCase(),
  METRICS_HASH_XML_PREFIX_LEN: parseIntEnv("METRICS_HASH_XML_PREFIX_LEN", 512),
  ENABLE_SSE: (process.env.ENABLE_SSE || "true").toLowerCase() === "true",
  CORS_ORIGIN: process.env.CORS_ORIGIN || "",
  APP_VERSION: process.env.APP_VERSION || "0.1.0",
  SERVE_WEB: parseBoolEnv("SERVE_WEB", process.env.NODE_ENV === "production"),
  WEB_DIST_DIR: process.env.WEB_DIST_DIR || ""
};
