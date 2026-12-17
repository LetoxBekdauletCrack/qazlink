export type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface RetryOptions {
  timeoutMs?: number;
  maxRetries?: number;
  baseDelayMs?: number;
  fetchImpl?: FetchLike;
}

/** Lightweight circuit breaker protecting external API integrations from cascading failures. */
export class CircuitBreaker {
  private failures = 0;
  private openUntil = 0;

  constructor(
    public readonly name: string,
    private readonly threshold = 3,
    private readonly cooldownMs = 30_000,
  ) {}

  isOpen(now = Date.now()): boolean {
    if (this.failures < this.threshold) return false;
    if (now >= this.openUntil) return false; // half-open probe allowed
    return true;
  }

  recordSuccess(): void {
    this.failures = 0;
    this.openUntil = 0;
  }

  recordFailure(now = Date.now()): void {
    this.failures += 1;
    if (this.failures >= this.threshold) {
      this.openUntil = now + this.cooldownMs;
    }
  }

  state(now = Date.now()): "closed" | "open" | "half-open" {
    if (this.failures < this.threshold) return "closed";
    return now < this.openUntil ? "open" : "half-open";
  }
}

/** Executes HTTP requests with explicit timeout, exponential backoff + jitter, and circuit breaking. */
export async function fetchWithResilience(
  url: string,
  init: RequestInit,
  breaker: CircuitBreaker,
  opts: RetryOptions = {},
): Promise<Response> {
  if (breaker.isOpen()) {
    throw new Error(`Circuit breaker open for ${breaker.name}`);
  }

  const timeoutMs = opts.timeoutMs ?? 4_000;
  const maxRetries = opts.maxRetries ?? 2;
  const baseDelayMs = opts.baseDelayMs ?? 150;
  const fetchFn = opts.fetchImpl ?? fetch;

  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error(`Timeout after ${timeoutMs}ms`)), timeoutMs);
      try {
        const res = await fetchFn(url, { ...init, signal: controller.signal });
        if (res.status >= 500 || res.status === 429) {
          throw new Error(`Upstream ${breaker.name} returned HTTP ${res.status}`);
        }
        breaker.recordSuccess();
        return res;
      } finally {
        clearTimeout(timer);
      }
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) {
        const jitter = Math.floor(Math.random() * 50);
        const delay = baseDelayMs * Math.pow(2, attempt) + jitter;
        await new Promise((r) => setTimeout(r, delay));
      }
    }
  }

  breaker.recordFailure();
  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
