import { GoogleGenAI, ThinkingLevel } from "@google/genai";

// Server-only module: reads the API key from the environment. Never import from client code.

let client: GoogleGenAI | null = null;

export function geminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function getClient(): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

/** Primary model first; a backup model is tried once when the primary is overloaded. */
function modelChain(): { model: string; thinking: ThinkingLevel; timeoutMs: number }[] {
  const primary = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const backup = process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash";
  // The lite model normally answers in 2–10 s. When it's overloaded the backup is often slow too,
  // so both get short leashes and the rule-based planner takes over quickly.
  const chain = [{ model: primary, thinking: ThinkingLevel.MINIMAL, timeoutMs: 12_000 }];
  if (backup !== primary) chain.push({ model: backup, thinking: ThinkingLevel.MINIMAL, timeoutMs: 10_000 });
  return chain;
}

export class AiTimeoutError extends Error {
  constructor() {
    super("The AI took too long to answer");
    this.name = "AiTimeoutError";
  }
}

/** Overload, rate limit, server error or timeout: worth trying the backup model. */
function isTransient(e: unknown): boolean {
  if (e instanceof AiTimeoutError) return true;
  const msg = e instanceof Error ? e.message : String(e);
  return /"code":\s*(429|500|502|503|504)|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|fetch failed/i.test(msg);
}

/**
 * Asks Gemini for JSON matching `jsonSchema`. Returns the parsed (still untrusted) value;
 * callers must validate it with Zod before use.
 */
export async function generateJson(opts: {
  system: string;
  prompt: string;
  jsonSchema: object;
  temperature?: number;
  /** wall-clock deadline (ms since epoch); no model is tried after it */
  deadline?: number;
}): Promise<unknown> {
  let lastError: unknown;
  for (const { model, thinking, timeoutMs } of modelChain()) {
    const remaining = (opts.deadline ?? Infinity) - Date.now();
    if (remaining < 3_000) break;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), Math.min(timeoutMs, remaining));
    try {
      const res = await getClient().models.generateContent({
        model,
        contents: opts.prompt,
        config: {
          systemInstruction: opts.system,
          responseMimeType: "application/json",
          responseJsonSchema: opts.jsonSchema,
          temperature: opts.temperature ?? 0.7,
          thinkingConfig: { thinkingLevel: thinking },
          abortSignal: controller.signal,
        },
      });
      const text = res.text;
      if (!text) throw new Error("Empty AI response");
      return JSON.parse(text);
    } catch (e) {
      lastError = controller.signal.aborted ? new AiTimeoutError() : e;
      console.warn(`[gemini] ${model} failed: ${lastError instanceof Error ? lastError.message.slice(0, 160) : lastError}`);
      if (!isTransient(lastError)) break;
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError ?? new AiTimeoutError();
}
