import { FastifyInstance } from "fastify";
import { env } from "../config/env";
import { getColumnsMeta, columnExists } from "../services/metaService";
import { getResolvedColumns } from "../services/importsService";
import { getSample } from "../services/importsService";
import { clampInt } from "../utils/validate";

export async function metaRoutes(app: FastifyInstance) {
  app.get("/meta/columns", async () => {
    const columns = await getColumnsMeta();
    return { table: "sdiTMImportData", columns };
  });

  app.get("/meta/sample", async (request) => {
    const query = request.query as { limit?: string; lookbackDays?: string };
    const limit = clampInt(Number(query.limit) || 5, 1, 100, 5);
    const lookbackDays = clampInt(Number(query.lookbackDays) || env.DEFAULT_LOOKBACK_DAYS, 1, 90, env.DEFAULT_LOOKBACK_DAYS);
    const rows = await getSample(limit, lookbackDays);
    return { limit, lookbackDays, rows };
  });

  app.get("/meta/features", async () => {
    const columns = await getColumnsMeta();
    const resolved = await getResolvedColumns();
    return {
      orderNumberEnabled: Boolean(env.METRICS_ORDER_NUMBER_COLUMN) && columnExists(columns, env.METRICS_ORDER_NUMBER_COLUMN),
      xmlReturnEnabled: Boolean(env.METRICS_XML_RETURN_COLUMN) && columnExists(columns, env.METRICS_XML_RETURN_COLUMN),
      xmlDataEnabled: Boolean(env.METRICS_XML_DATA_COLUMN) && columnExists(columns, env.METRICS_XML_DATA_COLUMN),
      sseEnabled: env.ENABLE_SSE,
      columns: {
        pkColumn: resolved.pkColumn,
        orderNumberColumn: resolved.orderNumberColumn,
        xmlReturnColumn: resolved.xmlReturnColumn,
        xmlDataColumn: resolved.xmlDataColumn
      }
    };
  });
}
