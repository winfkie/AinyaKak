import type { EngineMeta } from "./types";
import { nowIso } from "./text";

const DEFAULT_BASE_URL = "https://generativelanguage.googleapis.com/v1beta";
const DEFAULT_MODEL = "gemini-2.5-flash";

/**
 * Model yang dicoba berurutan bila model utama tidak tersedia untuk kunci ini.
 * Google menonaktifkan model lama untuk akun baru, jadi rantai ini menjaga
 * aplikasi tetap hidup tanpa perlu deploy ulang.
 */
const FALLBACK_MODELS = ["gemini-3.5-flash-lite", "gemini-flash-lite-latest", "gemini-flash-latest"];

export interface RouterMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export class RouterError extends Error {
  status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = "RouterError";
    this.status = status;
  }
}

function baseUrl(): string {
  const raw = (process.env.GEMINI_BASE_URL || DEFAULT_BASE_URL).trim();
  return raw.replace(/\/+$/, "");
}

export function routerKey(): string {
  return (process.env.GEMINI_API_KEY || "").trim();
}

export function routerModel(): string {
  return (process.env.GEMINI_MODEL || DEFAULT_MODEL).trim() || DEFAULT_MODEL;
}

export function routerConfigured(): boolean {
  return routerKey().length > 0;
}

export function routerInfo() {
  return {
    baseUrl: baseUrl(),
    model: routerModel(),
    configured: routerConfigured(),
    provider: "gemini",
  };
}

function stripFences(text: string): string {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json|markdown|md|text)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

function modelChain(): string[] {
  const primary = routerModel();
  return [primary, ...FALLBACK_MODELS].filter((m, i, all) => all.indexOf(m) === i);
}

type GeminiResponse = {
  modelVersion?: string;
  candidates?: {
    finishReason?: string;
    content?: { parts?: { text?: unknown; thought?: boolean }[] };
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { code?: number; message?: string; status?: string };
};

function readText(json: GeminiResponse): string {
  const parts = json?.candidates?.[0]?.content?.parts ?? [];
  return parts
    .filter((part) => part && part.thought !== true)
    .map((part) => (typeof part.text === "string" ? part.text : ""))
    .join("")
    .trim();
}

/**
 * Panggil Gemini API langsung (generateContent).
 * Melempar RouterError untuk semua kegagalan supaya pemanggil bisa fallback lokal.
 */
export async function chatCompletion(
  messages: RouterMessage[],
  options: { temperature?: number; maxTokens?: number; timeoutMs?: number; json?: boolean } = {},
): Promise<{ text: string; model: string }> {
  const key = routerKey();
  if (!key) {
    throw new RouterError("GEMINI_API_KEY belum diisi.", 0);
  }

  const systemText = messages
    .filter((m) => m.role === "system")
    .map((m) => m.content)
    .join("\n\n")
    .trim();

  const contents = messages
    .filter((m) => m.role !== "system")
    .map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

  if (contents.length === 0) {
    throw new RouterError("Tidak ada pesan untuk dikirim ke Gemini.", 400);
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig: {
      temperature: options.temperature ?? 0.4,
      maxOutputTokens: options.maxTokens ?? 4096,
      ...(options.json ? { responseMimeType: "application/json" } : {}),
    },
  };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }

  let lastError: RouterError | null = null;

  for (const model of modelChain()) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 60_000);

    try {
      const response = await fetch(`${baseUrl()}/models/${encodeURIComponent(model)}:generateContent`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify(body),
        signal: controller.signal,
        cache: "no-store",
      });

      const json = (await response.json().catch(() => ({}))) as GeminiResponse;

      if (!response.ok) {
        const detail = (json?.error?.message || "").replace(/\s+/g, " ").slice(0, 180);
        const status = json?.error?.code || response.status;
        const notAvailable = response.status === 404 || /no longer available|not found|unsupported/i.test(detail);
        lastError = new RouterError(
          `Gemini menolak permintaan (HTTP ${response.status})${detail ? `: ${detail}` : "."}`,
          status,
        );
        if (notAvailable) continue;
        throw lastError;
      }

      if (json?.promptFeedback?.blockReason) {
        throw new RouterError(`Gemini memblokir permintaan (${json.promptFeedback.blockReason}).`, 400);
      }

      const text = readText(json);
      if (!text) {
        const finish = json?.candidates?.[0]?.finishReason;
        throw new RouterError(
          finish === "MAX_TOKENS"
            ? "Gemini kehabisan token sebelum menyelesaikan jawaban."
            : "Gemini mengembalikan respons kosong.",
        );
      }

      return { text: stripFences(text), model: json.modelVersion || model };
    } catch (error) {
      if (error instanceof RouterError) {
        lastError = error;
        continue;
      }
      const err = error as Error;
      if (err.name === "AbortError") {
        lastError = new RouterError("Gemini timeout — tidak merespons tepat waktu.", 504);
        continue;
      }
      lastError = new RouterError(`Tidak bisa menghubungi Gemini: ${err.message}`, 0);
      continue;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError ?? new RouterError("Gemini tidak bisa dihubungi.");
}

/** Ambil objek JSON pertama dari teks model, toleran terhadap fence & trailing comma. */
export function extractJson<T>(text: string): T {
  const cleaned = stripFences(text);
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) {
    throw new RouterError("Respons model bukan JSON yang valid.");
  }

  const slice = cleaned.slice(start, end + 1);
  const attempts = [
    slice,
    slice.replace(/,\s*([}\]])/g, "$1"),
    slice.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/,\s*([}\]])/g, "$1"),
  ];

  for (const attempt of attempts) {
    try {
      return JSON.parse(attempt) as T;
    } catch {
      /* coba varian berikutnya */
    }
  }

  throw new RouterError("JSON dari model tidak bisa dibaca.");
}

export function meta(
  engine: EngineMeta["engine"],
  model: string,
  startedAt: number,
  note?: string,
): EngineMeta {
  return {
    engine,
    model,
    latencyMs: Date.now() - startedAt,
    generatedAt: nowIso(),
    ...(note ? { note } : {}),
  };
}
