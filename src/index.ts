import { build } from "./server.js";
import { memoryStore, pgStore } from "./store.js";
import { createTelemetry } from "./telemetry.js";

const telemetry = createTelemetry(process.env);
const poolMax = Number(process.env.PG_POOL_MAX ?? 20);
const store = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL, poolMax) : memoryStore();
const app = build(store, process.env, telemetry);

const port = Number(process.env.PORT ?? 3000);
await app.listen({ port, host: "0.0.0.0" });

const shutdown = async () => {
  await app.close();
  await telemetry.shutdown();
  process.exit(0);
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
