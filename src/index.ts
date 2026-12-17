import { build } from "./server.js";
import { memoryStore, pgStore } from "./store.js";

const store = process.env.DATABASE_URL ? pgStore(process.env.DATABASE_URL) : memoryStore();
build(store).listen({ port: Number(process.env.PORT ?? 3000), host: "0.0.0.0" });
