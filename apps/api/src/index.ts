import { env } from "./config/env";
import { buildApp } from "./app";
import { closePool } from "./db/pool";
import { validateConfiguredColumns } from "./services/importsService";
import { getWebDistInfo } from "./utils/webDist";

async function main() {
  const app = buildApp();

  try {
    await validateConfiguredColumns();
  } catch (err: any) {
    app.log.warn({ err }, "column validation skipped/failed");
  }

  const onClose = async () => {
    try {
      await closePool();
    } catch {}
  };

  process.on("SIGINT", async () => {
    await onClose();
    process.exit(0);
  });
  process.on("SIGTERM", async () => {
    await onClose();
    process.exit(0);
  });

  await app.listen({ port: env.PORT, host: "0.0.0.0" });
  const webDistInfo = getWebDistInfo();
  app.log.info(
    {
      host: "0.0.0.0",
      port: env.PORT,
      serveWeb: env.SERVE_WEB,
      webDistDirResolved: webDistInfo.dir,
      webDistExists: webDistInfo.exists
    },
    "server_started"
  );
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
