// The one place this step's model and endpoint are pinned.
// Route: zero-cost (docs/quratulain-zero-cost-ai-workflow.md). The worker calls
// Gemini through its OpenAI-compatible endpoint, so a tool call travels as
// tool_calls[] with an id, and comes back as a role "tool" message with that id.
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { config as loadEnv } from "dotenv";
import { z } from "zod";

// Prefer worker/.env; fall back to the repo root .env, where the key already lives.
const localEnv = fileURLToPath(new URL("../.env", import.meta.url));
const rootEnv = fileURLToPath(new URL("../../../.env", import.meta.url));
loadEnv({ path: existsSync(localEnv) ? localEnv : rootEnv, quiet: true });

export const PINNED_MODEL = "gemini-3.8-flash";
export const GEMINI_OPENAI_BASE_URL =
  "https://generativelanguage.googleapis.com/v1beta/openai/";

const Env = z.object({
  GEMINI_API_KEY: z.string().min(1, "GEMINI_API_KEY is missing from .env"),
  MODEL_NAME: z.string().min(1).optional(),
});

// Read lazily, so tests with a fake client never need a key.
export function loadConfig() {
  const env = Env.parse(process.env);
  return {
    apiKey: env.GEMINI_API_KEY,
    model: env.MODEL_NAME ?? PINNED_MODEL,
    baseURL: GEMINI_OPENAI_BASE_URL,
    // Room for a short triage of ~15 invoices; step 2 adds real limits.
    maxTokens: 4096,
  } as const;
}
