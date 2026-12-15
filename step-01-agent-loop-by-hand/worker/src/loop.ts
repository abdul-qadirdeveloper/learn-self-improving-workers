// The agent loop, by hand: call, keep, check, run, return.
// The conversation is an array this program owns; the API remembers nothing.
import type OpenAI from "openai";
import type { ToolRunner } from "./tools.js";

type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;
type Completion = OpenAI.Chat.Completions.ChatCompletion;
type Tool = OpenAI.Chat.Completions.ChatCompletionTool;

/** The one thing the loop needs from a model client, so tests can pass a fake. */
export interface ModelClient {
  complete(request: {
    model: string;
    messages: Message[];
    tools: Tool[];
    max_tokens: number;
  }): Promise<{ completion: Completion; requestId: string | null }>;
}

export type StopReason = "end_turn" | "max_tokens" | "refusal" | "turn_limit" | "unexpected";

export interface LoopResult {
  stopReason: StopReason;
  finalText: string;
  turns: number;
  requestIds: string[];
  messages: Message[];
}

export interface LoopOptions {
  client: ModelClient;
  model: string;
  system: string;
  user: string;
  tools: Tool[];
  runTool: ToolRunner;
  maxTokens: number;
  /** A plain safety net so a confused model can't loop forever; step 2 adds real limits. */
  maxTurns?: number;
  log?: (line: string) => void;
}

export async function runLoop(_opts: LoopOptions): Promise<LoopResult> {
  throw new Error("Not implemented yet: written after the tests are reviewed.");
}
