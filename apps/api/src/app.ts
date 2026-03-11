import Fastify from "fastify";
import cors from "@fastify/cors";
import fastifyStatic from "@fastify/static";
import { env } from "./config/env";
import { healthRoutes } from "./routes/health";
import { metaRoutes } from "./routes/meta";
import { importsRoutes } from "./routes/imports";
import { streamRoutes } from "./routes/stream";
import { AppError } from "./utils/errors";
import { getWebDistInfo } from "./utils/webDist";

export function buildApp() {
  const app = Fastify({
    logger: {
      level: "info"
    }
  });

  app.register(cors, {
    origin: env.CORS_ORIGIN ? env.CORS_ORIGIN.split(",").map((o) => o.trim()) : true,
    credentials: true
  });

  app.addHook("onResponse", async (req, reply) => {
    req.log.info({ method: req.method, url: req.url, statusCode: reply.statusCode }, "http");
  });

  if (!env.SERVE_WEB) {
    app.addHook("onRequest", async (req) => {
      if (req.url === "/" || req.url.startsWith("/?")) {
        req.log.warn({ url: req.url }, "web_disabled_root_request");
      }
    });
  }

  app.setErrorHandler((err, req, reply) => {
    const requestId = req.id;
    const details = (err as { details?: unknown }).details;

    if (err instanceof AppError) {
      req.log.warn({ requestId, err: err.message, details }, "app_error");
      return reply.code(err.statusCode).send({
        error: err.message,
        requestId
      });
    }

    req.log.error({ requestId, err }, "unhandled_error");
    return reply.code(500).send({
      error: "Internal Server Error",
      requestId
    });
  });

  app.register(healthRoutes);
  app.register(metaRoutes);
  app.register(importsRoutes);
  app.register(streamRoutes);

  const webDistInfo = getWebDistInfo();

  app.get("/__whoami", async () => {
    return {
      service: "api",
      version: env.APP_VERSION,
      serveWeb: env.SERVE_WEB,
      webDistDirResolved: webDistInfo.dir,
      enableSse: env.ENABLE_SSE
    };
  });

  app.post("/__log", async (req, reply) => {
    const payload = req.body as {
      type?: string;
      message?: string;
      meta?: Record<string, unknown>;
      ts?: string;
    };
    req.log.info({ payload }, "client_log");
    return reply.code(204).send();
  });

  if (env.SERVE_WEB) {
    if (webDistInfo.exists) {
      app.register(fastifyStatic, {
        root: webDistInfo.dir,
        wildcard: false
      });

      app.setNotFoundHandler((req, reply) => {
        const rawUrl = req.raw.url || req.url;
        const pathname = rawUrl.split("?")[0];
        const apiPrefixes = ["/health", "/imports", "/meta", "/stream", "/__whoami"];
        const isApiRoute = apiPrefixes.some(
          (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
        );

        if (pathname.startsWith("/assets/") || pathname.includes(".") || isApiRoute) {
          return reply.code(404).send({ error: "Not Found" });
        }

        reply.type("text/html");
        return (reply as any).sendFile("index.html");
      });
    } else {
      app.log.warn({ webDistDir: webDistInfo.dir }, "web_dist_not_found");

      app.get("/", async (_req, reply) => {
        reply
          .type("text/plain")
          .send(
            "WEB dist não encontrado. Rode pnpm -C apps/web build ou inicie o Vite em dev."
          );
      });
    }
  }

  return app;
}
