import { CircuitBreaker, fetchWithResilience, type FetchLike } from "./resilience.js";

const telegramBreaker = new CircuitBreaker("telegram", 3, 30_000);

export interface TelegramSendResult {
  sent: boolean;
  mode: "live" | "mock";
  error?: string;
}

/** Sends operational alerts or creator payment notifications via Telegram Bot API. */
export async function sendTelegramMessage(
  text: string,
  env = process.env,
  fetchImpl?: FetchLike,
): Promise<TelegramSendResult> {
  const token = env.TELEGRAM_BOT_TOKEN;
  const chatId = env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) {
    return { sent: false, mode: "mock" };
  }

  try {
    const res = await fetchWithResilience(
      `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
      },
      telegramBreaker,
      { timeoutMs: 3_000, maxRetries: 2, baseDelayMs: 100, fetchImpl },
    );
    return { sent: res.ok, mode: "live", ...(res.ok ? {} : { error: `HTTP ${res.status}` }) };
  } catch (err) {
    return { sent: false, mode: "live", error: err instanceof Error ? err.message : String(err) };
  }
}

export interface ParsedTelegramCommand {
  chatId: string;
  username: string;
  kind: "text" | "voice";
  text: string;
  voiceFileId?: string;
}

/** Extracts normalized text or voice payload from a Telegram Bot webhook update. */
export function parseTelegramUpdate(body: unknown): ParsedTelegramCommand | null {
  if (!body || typeof body !== "object") return null;
  const msg = (body as { message?: Record<string, unknown> }).message;
  if (!msg || typeof msg !== "object") return null;
  const chat = msg.chat as { id?: number | string } | undefined;
  if (!chat?.id) return null;
  const from = msg.from as { username?: string; first_name?: string } | undefined;
  const voice = msg.voice as { file_id?: string } | undefined;
  const text = typeof msg.text === "string" ? msg.text.trim() : "";

  if (voice?.file_id) {
    return {
      chatId: String(chat.id),
      username: from?.username || from?.first_name || "creator",
      kind: "voice",
      text: typeof msg.caption === "string" ? msg.caption : "",
      voiceFileId: voice.file_id,
    };
  }
  if (!text) return null;
  return {
    chatId: String(chat.id),
    username: from?.username || from?.first_name || "creator",
    kind: "text",
    text,
  };
}
