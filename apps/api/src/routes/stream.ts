import { FastifyInstance } from "fastify";
import { env } from "../config/env";
import { getRecentImports } from "../services/importsService";

export async function streamRoutes(app: FastifyInstance) {
  app.get("/stream/imports", async (request, reply) => {
    if (!env.ENABLE_SSE) {
      return reply.code(404).send({ error: "SSE disabled" });
    }

    const query = request.query as { sinceDt?: string };
    let sinceDt: Date | null = null;
    if (query.sinceDt) {
      const parsed = new Date(query.sinceDt);
      if (Number.isNaN(parsed.getTime())) {
        return reply.code(400).send({ error: "sinceDt must be ISO date" });
      }
      sinceDt = parsed;
    }

    reply.raw.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive"
    });

    let lastSentDt = sinceDt;
    let lastRowKey: string | null = null;

    const sendEvent = (event: string, data: any) => {
      reply.raw.write(`event: ${event}\n`);
      reply.raw.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    let inFlight = false;
    const interval = setInterval(async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const rows = await getRecentImports(lastSentDt, 50, request.log);
        let filtered = rows;
        const lastSentSnapshot = lastSentDt;
        if (lastSentSnapshot) {
          filtered = rows.filter((row) => {
            const rowDt = new Date(row.dtProcessing);
            if (rowDt > lastSentSnapshot) return true;
            if (
              rowDt.getTime() === lastSentSnapshot.getTime() &&
              lastRowKey &&
              row.rowKey > lastRowKey
            )
              return true;
            return false;
          });
        }

        if (filtered.length > 0) {
          const newest = filtered[0];
          lastSentDt = new Date(newest.dtProcessing);
          lastRowKey = newest.rowKey;
          sendEvent("imports:update", { rows: filtered });
        }
      } catch (err: any) {
        request.log.error({ err }, "sse poll failed");
        sendEvent("imports:error", { message: "db error" });
      } finally {
        inFlight = false;
      }
    }, 3000);

    request.raw.on("close", () => {
      clearInterval(interval);
    });
  });
}
