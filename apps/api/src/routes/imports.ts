import { FastifyInstance } from "fastify";
import { env } from "../config/env";
import { AppError } from "../utils/errors";
import { clampInt } from "../utils/validate";
import { getImportByRowKey, listImports } from "../services/importsService";

export async function importsRoutes(app: FastifyInstance) {
  app.get("/imports", async (request, reply) => {
    const query = request.query as {
      page?: string;
      limit?: string;
      lookbackDays?: string;
      contextType?: string;
      hasError?: string;
      orderNumber?: string;
      xmlReturn?: string;
      xmlData?: string;
    };

    const page = clampInt(Number(query.page) || 1, 1, Number.MAX_SAFE_INTEGER, 1);
    const limit = clampInt(Number(query.limit) || 50, 1, env.MAX_LIMIT, 50);
    const lookbackDays = clampInt(Number(query.lookbackDays) || env.DEFAULT_LOOKBACK_DAYS, 1, 90, env.DEFAULT_LOOKBACK_DAYS);

    let hasError: 0 | 1 | undefined;
    if (query.hasError && query.hasError !== "ALL") {
      if (query.hasError !== "0" && query.hasError !== "1") {
        return reply.code(400).send({ error: "hasError must be 0, 1, or ALL" });
      }
      hasError = query.hasError === "1" ? 1 : 0;
    }

    let contextType: "SOR" | "CRM" | undefined;
    if (query.contextType && query.contextType !== "ALL") {
      if (query.contextType !== "SOR" && query.contextType !== "CRM") {
        return reply.code(400).send({ error: "contextType must be SOR, CRM, or ALL" });
      }
      contextType = query.contextType as "SOR" | "CRM";
    }

    try {
      const result = await listImports(
        {
          page,
          limit,
          lookbackDays,
          contextType,
          hasError,
          orderNumber: query.orderNumber,
          xmlReturn: query.xmlReturn,
          xmlData: query.xmlData
        },
        request.log
      );

      return {
        page,
        limit,
        totalCount: result.totalCount,
        rows: result.rows
      };
    } catch (err: any) {
      if (err instanceof AppError) {
        return reply.code(err.statusCode).send({ error: err.message, requestId: request.id });
      }
      request.log.error({ err, requestId: request.id }, "listImports failed");
      return reply.code(500).send({ error: "Internal Server Error", requestId: request.id });
    }
  });

  app.get("/imports/:rowKey", async (request, reply) => {
    const params = request.params as { rowKey: string };

    try {
      const item = await getImportByRowKey(params.rowKey, request.log);
      if (!item) return reply.code(404).send({ error: "not found" });
      request.log.info(
        {
          rowKey: params.rowKey,
          hasXmlReturn: Boolean((item as any).xmlReturnFull),
          hasXmlData: Boolean((item as any).xmlDataFull)
        },
        "import_detail_payload"
      );
      return { row: item };
    } catch (err: any) {
      if (err instanceof AppError) {
        return reply.code(err.statusCode).send({ error: err.message, requestId: request.id });
      }
      request.log.error({ err, requestId: request.id }, "getImportByRowKey failed");
      return reply.code(500).send({ error: "Internal Server Error", requestId: request.id });
    }
  });
}
