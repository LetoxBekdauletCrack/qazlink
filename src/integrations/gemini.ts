import { CircuitBreaker, fetchWithResilience, type FetchLike } from "./resilience.js";

const geminiBreaker = new CircuitBreaker("gemini", 3, 30_000);

export interface BioRequest {
  name: string;
  niche: string;
  locale: "kz" | "ru" | "en";
}

export interface BioResponse {
  bio: string;
  offerHeadline: string;
  source: "gemini" | "fallback";
}

function deterministicFallback(input: BioRequest): BioResponse {
  if (input.locale === "kz") {
    return {
      bio: `${input.name} — ${input.niche} саласындағы сарапшы. Пайдалы материалдар мен кеңестер төменде.`,
      offerHeadline: `${input.niche}: жеке кеңес және дайын өнімдер (Kaspi арқылы төлем)`,
      source: "fallback",
    };
  }
  if (input.locale === "en") {
    return {
      bio: `${input.name} — ${input.niche} creator. Guides, digital products, and bookings below.`,
      offerHeadline: `Book ${input.niche} session or grab templates instantly`,
      source: "fallback",
    };
  }
  return {
    bio: `${input.name} — эксперт в нише «${input.niche}». Все ссылки, гайды и запись ниже.`,
    offerHeadline: `${input.niche}: консультации и цифровые продукты с оплатой Kaspi`,
    source: "fallback",
  };
}

/** Generates localized creator bio & product offer via Gemini API with resilient fallback. */
export async function generateCreatorBio(
  input: BioRequest,
  env = process.env,
  fetchImpl?: FetchLike,
): Promise<BioResponse> {
  const apiKey = env.GEMINI_API_KEY;
  if (!apiKey || geminiBreaker.isOpen()) {
    return deterministicFallback(input);
  }

  try {
    const prompt = `Write a concise 1-sentence bio (max 140 chars) and 1-sentence offer headline for Kazakhstan creator "${input.name}" in niche "${input.niche}" in language "${input.locale}". Respond strictly as JSON {"bio":"...","offerHeadline":"..."}.`;
    const res = await fetchWithResilience(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      },
      geminiBreaker,
      { timeoutMs: 4_000, maxRetries: 1, baseDelayMs: 100, fetchImpl },
    );

    if (!res.ok) return deterministicFallback(input);
    const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return deterministicFallback(input);
    const parsed = JSON.parse(jsonMatch[0]) as { bio?: string; offerHeadline?: string };
    if (!parsed.bio || !parsed.offerHeadline) return deterministicFallback(input);
    return {
      bio: parsed.bio.slice(0, 180),
      offerHeadline: parsed.offerHeadline.slice(0, 180),
      source: "gemini",
    };
  } catch {
    return deterministicFallback(input);
  }
}

export function getGeminiBreakerState(): string {
  return geminiBreaker.state();
}
