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

export async function runLoop(opts: LoopOptions): Promise<LoopResult> {
  const log = opts.log ?? (() => {});
  const maxTurns = opts.maxTurns ?? 12;
  const messages: Message[] = [
    { role: "system", content: opts.system },
    { role: "user", content: opts.user },
  ];
  const requestIds: string[] = [];

  for (let turn = 1; turn <= maxTurns; turn++) {
    // 1. Call: the whole array, every time.
    const { completion, requestId } = await opts.client.complete({
      model: opts.model,
      messages,
      tools: opts.tools,
      max_tokens: opts.maxTokens,
    });
    requestIds.push(requestId ?? completion.id);
    const choice = completion.choices[0];
    if (!choice) throw new Error("The model returned no choices.");

    // 2. Keep: the model's message goes into the array unchanged.
    messages.push(choice.message as Message);

    const toolCalls = choice.message.tool_calls ?? [];
    const text = choice.message.content ?? "";
    log(`turn ${turn}: finish_reason=${choice.finish_reason}, tool calls=${toolCalls.length}, request=${requestIds.at(-1)}`);

    // 3. Check: why did it stop? Gemini can say "stop" while still sending
    // tool calls, so the presence of tool calls wins.
    if (choice.finish_reason === "tool_calls" || toolCalls.length > 0) {
      // 4. Run every tool asked for, and 5. return exactly one result per call, matched by id.
      for (const call of toolCalls) {
        if (call.type !== "function") {
          messages.push({ role: "tool", tool_call_id: call.id, content: JSON.stringify({ is_error: true, message: `Unsupported tool call type ${call.type}.` }) });
          continue;
        }
        // A tool that throws must not crash the run: it becomes an is_error result.
        const outcome = await opts.runTool(call.function.name, call.function.arguments).catch((err: unknown) => ({
          content: JSON.stringify({ is_error: true, message: err instanceof Error ? err.message : String(err) }),
          isError: true,
        }));
        log(`  ${call.function.name}(${call.function.arguments}) -> ${outcome.isError ? "ERROR " : ""}${outcome.content.slice(0, 120)}`);
        messages.push({ role: "tool", tool_call_id: call.id, content: outcome.content });
      }
      continue;
    }

    switch (choice.finish_reason) {
      case "stop":
        return { stopReason: "end_turn", finalText: text, turns: turn, requestIds, messages };
      case "length":
        // Cut off: never present a half-written triage as finished.
        return { stopReason: "max_tokens", finalText: text, turns: turn, requestIds, messages };
      case "content_filter":
        return { stopReason: "refusal", finalText: text, turns: turn, requestIds, messages };
      default:
        return { stopReason: "unexpected", finalText: text, turns: turn, requestIds, messages };
    }
  }
  return { stopReason: "turn_limit", finalText: "", turns: maxTurns, requestIds, messages };
}
