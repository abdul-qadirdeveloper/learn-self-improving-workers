// The loop on its own: a fake model and a fake tool runner, no files, no API calls.
import { describe, expect, it } from "vitest";
import { runLoop } from "../src/loop.js";
import type { ToolRunner } from "../src/tools.js";
import { toolDefinitions } from "../src/tools.js";
import { fakeClient, reply } from "./fake-client.js";

/** A fake tool runner that records each call. "broken" fails; "explodes" throws. */
function fakeTools() {
  const calls: { name: string; args: string }[] = [];
  const runTool: ToolRunner = async (name, args) => {
    calls.push({ name, args });
    if (name === "broken") return { content: JSON.stringify({ is_error: true, message: "PO not found" }), isError: true };
    if (name === "explodes") throw new Error("disk on fire");
    return { content: JSON.stringify({ ok: name }), isError: false };
  };
  return { runTool, calls };
}

const base = { model: "fake", system: "test", user: "Triage", tools: toolDefinitions, maxTokens: 1000 };

describe("the agent loop", () => {
  it("runs every tool asked for and sends exactly one result per call, matched by id", async () => {
    const { client, requests } = fakeClient([
      reply({
        finish: "tool_calls",
        calls: [
          { id: "call_a", name: "list_open_invoices", args: "{}" },
          { id: "call_b", name: "get_purchase_order", args: '{"po_number":"PO-KF-0007"}' },
        ],
      }),
      reply({ finish: "stop", text: "done" }),
    ]);
    const { runTool, calls } = fakeTools();
    const result = await runLoop({ ...base, client, runTool });

    expect(calls.map((c) => c.name)).toEqual(["list_open_invoices", "get_purchase_order"]);
    const toolMsgs = requests[1]!.filter((m) => m.role === "tool");
    expect(toolMsgs.map((m) => m.tool_call_id)).toEqual(["call_a", "call_b"]);
    expect(JSON.parse(toolMsgs[1]!.content as string)).toEqual({ ok: "get_purchase_order" });
    expect(result.stopReason).toBe("end_turn");
  });

  it("keeps the model's message unchanged in the array it owns", async () => {
    const first = reply({ finish: "tool_calls", calls: [{ id: "call_k", name: "list_open_invoices", args: "{}" }] });
    const { client, requests } = fakeClient([first, reply({ finish: "stop", text: "done" })]);
    await runLoop({ ...base, client, runTool: fakeTools().runTool });

    // Second request = system, user, the assistant message as received, its one tool result.
    expect(requests[1]!.map((m) => m.role)).toEqual(["system", "user", "assistant", "tool"]);
    expect(requests[1]![2]).toEqual(first.choices[0]!.message);
  });

  it("sends a failing tool back as is_error and carries on", async () => {
    const { client, requests } = fakeClient([
      reply({ finish: "tool_calls", calls: [{ id: "call_x", name: "broken", args: "{}" }] }),
      reply({ finish: "stop", text: "done" }),
    ]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    const toolMsg = requests[1]!.at(-1)!;
    expect(toolMsg).toMatchObject({ role: "tool", tool_call_id: "call_x" });
    expect(JSON.parse(toolMsg.content as string)).toMatchObject({ is_error: true });
    expect(result.stopReason).toBe("end_turn");
  });

  it("turns a tool that throws into an is_error result, not a crash", async () => {
    const { client, requests } = fakeClient([
      reply({ finish: "tool_calls", calls: [{ id: "call_e", name: "explodes", args: "{}" }] }),
      reply({ finish: "stop", text: "done" }),
    ]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    const toolMsg = requests[1]!.at(-1)!;
    expect(toolMsg).toMatchObject({ role: "tool", tool_call_id: "call_e" });
    expect(JSON.parse(toolMsg.content as string)).toMatchObject({ is_error: true, message: "disk on fire" });
    expect(result.stopReason).toBe("end_turn");
  });

  it("stops on end_turn and does not call the model again", async () => {
    const { client, requests } = fakeClient([reply({ finish: "stop", text: "all clear" })]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    expect(result).toMatchObject({ stopReason: "end_turn", finalText: "all clear", turns: 1 });
    expect(requests).toHaveLength(1);
  });

  it("still runs tools when Gemini says stop but sends tool calls", async () => {
    const { client } = fakeClient([
      reply({ finish: "stop", calls: [{ id: "call_q", name: "list_open_invoices", args: "{}" }] }),
      reply({ finish: "stop", text: "done" }),
    ]);
    const { runTool, calls } = fakeTools();
    const result = await runLoop({ ...base, client, runTool });
    expect(calls).toHaveLength(1);
    expect(result.turns).toBe(2);
  });

  it("reports a cut-off answer as max_tokens, not as a finished triage", async () => {
    const { client } = fakeClient([reply({ finish: "length", text: "IRM-5604 | needs a" })]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    expect(result.stopReason).toBe("max_tokens");
  });

  it("reports a content filter stop as refusal", async () => {
    const { client } = fakeClient([reply({ finish: "content_filter" })]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    expect(result.stopReason).toBe("refusal");
  });

  it("stops at the turn limit instead of looping forever", async () => {
    const forever = Array.from({ length: 5 }, (_, i) =>
      reply({ finish: "tool_calls", calls: [{ id: `c${i}`, name: "list_open_invoices", args: "{}" }] }),
    );
    const { client } = fakeClient(forever);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool, maxTurns: 3 });
    expect(result).toMatchObject({ stopReason: "turn_limit", turns: 3 });
  });

  it("records one request id per model call", async () => {
    const { client } = fakeClient([
      reply({ finish: "tool_calls", calls: [{ id: "c1", name: "list_open_invoices", args: "{}" }] }),
      reply({ finish: "stop", text: "done" }),
    ]);
    const result = await runLoop({ ...base, client, runTool: fakeTools().runTool });
    expect(result.requestIds).toEqual(["req-1", "req-2"]);
  });
});
