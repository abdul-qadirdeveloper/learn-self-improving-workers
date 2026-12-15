// A fake model client: plays back scripted replies and records every request.
import type OpenAI from "openai";
import type { ModelClient } from "../src/loop.js";

type Completion = OpenAI.Chat.Completions.ChatCompletion;
type Message = OpenAI.Chat.Completions.ChatCompletionMessageParam;

export function reply(opts: {
  finish: Completion["choices"][number]["finish_reason"];
  text?: string;
  calls?: { id: string; name: string; args: string }[];
}): Completion {
  return {
    id: `fake-${Math.random().toString(36).slice(2, 8)}`,
    object: "chat.completion",
    created: 0,
    model: "fake",
    choices: [
      {
        index: 0,
        finish_reason: opts.finish,
        logprobs: null,
        message: {
          role: "assistant",
          content: opts.text ?? null,
          refusal: null,
          ...(opts.calls
            ? {
                tool_calls: opts.calls.map((c) => ({
                  id: c.id,
                  type: "function" as const,
                  function: { name: c.name, arguments: c.args },
                })),
              }
            : {}),
        },
      },
    ],
  };
}

export function fakeClient(script: Completion[]) {
  const requests: Message[][] = [];
  const client: ModelClient = {
    async complete(request) {
      requests.push(structuredClone(request.messages));
      const next = script.shift();
      if (!next) throw new Error("Fake client ran out of scripted replies.");
      return { completion: next, requestId: `req-${requests.length}` };
    },
  };
  return { client, requests };
}
