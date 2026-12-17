import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { CircuitBreaker, fetchWithResilience, type FetchLike } from "./resilience.js";

const paymentBreaker = new CircuitBreaker("payments", 3, 30_000);

export interface CheckoutInput {
  slug: string;
  linkId: string;
  amount: number;
  provider: "kaspi" | "card";
  buyerContact?: string;
}

export interface CheckoutSession {
  eventId: string;
  checkoutUrl: string;
  provider: "kaspi" | "card";
  amount: number;
  mode: "gateway" | "sandbox";
}

export function signWebhookPayload(rawBody: string, secret: string): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

export function verifyWebhookSignature(rawBody: string, gotSignature: string, secret: string): boolean {
  if (!secret || !gotSignature) return false;
  const want = signWebhookPayload(rawBody, secret);
  if (gotSignature.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(gotSignature), Buffer.from(want));
}

/** Creates a Kaspi Pay / card checkout session with idempotency key and circuit-broken fallback. */
export async function createCheckoutSession(
  input: CheckoutInput,
  env = process.env,
  fetchImpl?: FetchLike,
): Promise<CheckoutSession> {
  const eventId = `pay_${randomUUID()}`;
  const gatewayUrl = env.PAYMENT_GATEWAY_URL;
  const gatewayKey = env.PAYMENT_GATEWAY_KEY;

  if (gatewayUrl && gatewayKey && !paymentBreaker.isOpen()) {
    try {
      const res = await fetchWithResilience(
        gatewayUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${gatewayKey}`,
            "Idempotency-Key": eventId,
          },
          body: JSON.stringify({
            orderId: eventId,
            amountKzt: input.amount,
            provider: input.provider,
            metadata: { slug: input.slug, linkId: input.linkId },
          }),
        },
        paymentBreaker,
        { timeoutMs: 4_000, maxRetries: 2, baseDelayMs: 120, fetchImpl },
      );
      if (res.ok) {
        const data = (await res.json()) as { checkoutUrl?: string };
        if (data.checkoutUrl) {
          return {
            eventId,
            checkoutUrl: data.checkoutUrl,
            provider: input.provider,
            amount: input.amount,
            mode: "gateway",
          };
        }
      }
    } catch {
      // Graceful degradation to signed sandbox checkout flow
    }
  }

  return {
    eventId,
    checkoutUrl: `/@${encodeURIComponent(input.slug)}?checkout=${encodeURIComponent(eventId)}&provider=${input.provider}`,
    provider: input.provider,
    amount: input.amount,
    mode: "sandbox",
  };
}
