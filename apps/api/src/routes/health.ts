import { FastifyInstance } from "fastify";
import { env } from "../config/env";
import { getPool } from "../db/pool";

export async function healthRoutes(app: FastifyInstance) {
  app.get("/health", async () => {
    return { status: "ok", version: env.APP_VERSION };
  });

  app.get("/health/db", async () => {
    const start = Date.now();
    const pool = await getPool();
    const result = await pool.request().query("SELECT 1 AS ok");
    const latencyMs = Date.now() - start;

    return { status: result.recordset[0]?.ok === 1 ? "ok" : "error", latencyMs };
  });
}