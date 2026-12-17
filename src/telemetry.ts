import { NodeSDK } from "@opentelemetry/sdk-node";
import { context, trace, SpanStatusCode, type Span } from "@opentelemetry/api";
import { logs, SeverityNumber } from "@opentelemetry/api-logs";
import { resourceFromAttributes } from "@opentelemetry/resources";
import { Counter, Histogram, Registry, collectDefaultMetrics } from "prom-client";

export interface TelemetryHandle {
  registry: Registry;
  environment: string;
  version: string;
  httpRequests: Counter<"method" | "route" | "status">;
  httpDuration: Histogram<"method" | "route" | "status">;
  linkClicks: Counter<"utm_source">;
  payments: Counter<"provider" | "status">;
  leads: Counter<"channel">;
  externalApiErrors: Counter<"integration">;
  emitLog: (level: "info" | "warn" | "error", message: string, attrs?: Record<string, unknown>) => void;
  shutdown: () => Promise<void>;
}

let sdkInstance: NodeSDK | null = null;

/** Initializes Prometheus metrics and optional 3-signal OTel SDK (traces, metrics, OTLP logs). */
export function createTelemetry(env = process.env): TelemetryHandle {
  const serviceName = env.OTEL_SERVICE_NAME || "qazlink";
  const environment = env.APP_ENV || env.NODE_ENV || "development";
  const version = env.APP_VERSION || "0.1.0";

  if (env.OTEL_EXPORTER_OTLP_ENDPOINT && !sdkInstance) {
    sdkInstance = new NodeSDK({
      serviceName,
      resource: resourceFromAttributes({
        "service.name": serviceName,
        "deployment.environment": environment,
        "service.version": version,
      }),
    });
    sdkInstance.start();
  }

  const registry = new Registry();
  registry.setDefaultLabels({ environment, version });
  if (env.NODE_ENV !== "test") {
    collectDefaultMetrics({ register: registry });
  }

  const httpRequests = new Counter({
    name: "qazlink_http_requests_total",
    help: "Total HTTP requests processed",
    labelNames: ["method", "route", "status"] as const,
    registers: [registry],
  });

  const httpDuration = new Histogram({
    name: "qazlink_http_request_duration_seconds",
    help: "HTTP request latency distribution",
    labelNames: ["method", "route", "status"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5],
    registers: [registry],
  });

  const linkClicks = new Counter({
    name: "qazlink_link_clicks_total",
    help: "Tracked link redirects by utm_source",
    labelNames: ["utm_source"] as const,
    registers: [registry],
  });

  const payments = new Counter({
    name: "qazlink_payments_total",
    help: "Processed payment webhooks",
    labelNames: ["provider", "status"] as const,
    registers: [registry],
  });

  const leads = new Counter({
    name: "qazlink_leads_total",
    help: "Creator lead captures",
    labelNames: ["channel"] as const,
    registers: [registry],
  });

  const externalApiErrors = new Counter({
    name: "qazlink_external_api_errors_total",
    help: "Failed external integration calls",
    labelNames: ["integration"] as const,
    registers: [registry],
  });

  const otelLogger = logs.getLogger(serviceName, version);

  const emitLog = (level: "info" | "warn" | "error", message: string, attrs: Record<string, unknown> = {}) => {
    const activeSpan = trace.getSpan(context.active());
    const spanCtx = activeSpan?.spanContext();
    const severityMap = {
      info: SeverityNumber.INFO,
      warn: SeverityNumber.WARN,
      error: SeverityNumber.ERROR,
    };
    otelLogger.emit({
      severityNumber: severityMap[level],
      severityText: level.toUpperCase(),
      body: message,
      attributes: {
        ...attrs,
        environment,
        version,
        ...(spanCtx ? { trace_id: spanCtx.traceId, span_id: spanCtx.spanId } : {}),
      },
    });
  };

  return {
    registry,
    environment,
    version,
    httpRequests,
    httpDuration,
    linkClicks,
    payments,
    leads,
    externalApiErrors,
    emitLog,
    async shutdown() {
      if (sdkInstance) {
        await sdkInstance.shutdown();
        sdkInstance = null;
      }
    },
  };
}

/** Runs an async operation inside an OpenTelemetry trace span. */
export async function withSpan<T>(
  name: string,
  attrs: Record<string, string | number | boolean>,
  fn: (span: Span) => Promise<T>,
): Promise<T> {
  const tracer = trace.getTracer("qazlink");
  return tracer.startActiveSpan(name, { attributes: attrs }, async (span) => {
    try {
      const result = await fn(span);
      span.setStatus({ code: SpanStatusCode.OK });
      return result;
    } catch (err) {
      span.setStatus({ code: SpanStatusCode.ERROR, message: err instanceof Error ? err.message : String(err) });
      throw err;
    } finally {
      span.end();
    }
  });
}
