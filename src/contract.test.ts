import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";
import { build } from "./server.js";
import { memoryStore } from "./store.js";

describe("OpenAPI contract parity", () => {
  it("registers every path and HTTP method declared in openapi.yaml", async () => {
    const spec = load(readFileSync(resolve(process.cwd(), "openapi.yaml"), "utf8")) as {
      openapi: string;
      paths: Record<string, Record<string, unknown>>;
    };
    expect(spec.openapi).toBe("3.1.0");

    const app = build(memoryStore(), { ADMIN_TOKEN: "t", WEBHOOK_SECRET: "s" } as NodeJS.ProcessEnv);
    await app.ready();
    const routesOutput = app.printRoutes({ commonPrefix: false });

    for (const [openApiPath, methods] of Object.entries(spec.paths)) {
      const fastifyPath = openApiPath.replace(/\{([^}]+)\}/g, ":$1");
      for (const method of Object.keys(methods)) {
        const upper = method.toUpperCase();
        expect(
          app.hasRoute({ method: upper as "GET" | "POST" | "PATCH" | "DELETE", url: fastifyPath }),
          `Missing Fastify route ${upper} ${fastifyPath} from openapi.yaml\n${routesOutput}`,
        ).toBe(true);
      }
    }
  });
});
