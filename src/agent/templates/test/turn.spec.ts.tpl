import { describe, expect, it } from "vitest";
import { env } from "cloudflare:workers";
import type { HitlRequestData } from "@dynamicagents/agents-core/a2a";
import {
  createAgentHarness,
  TERMINAL_CALLBACK_STATES,
  type AgentHarness,
  type CapturedCallback
} from "@dynamicagents/agents-core/testing";
import { copy } from "@/copy";
import worker, { type TestEnv } from "./worker";

/**
 * `$TENANT`'s A2A lifecycle, driven end to end through core's edge, its host,
 * core's workflow and its agent, on a scripted model: every scenario goes in
 * as a gate-signed `SendMessage` and comes out as push callbacks.
 *
 * Core's own suite holds the lifecycle itself. What is checked here is that
 * **this** agent is wired into it: its host runs its tasks on its agent, its
 * session's Definition and plugins load, it can ask the person, and its words
 * are the ones a caller reads when something goes wrong.
 *
 * **One caller per spec.** An object runs its turns one at a time, so two specs
 * sharing a caller would serialize and see each other's callbacks.
 */

const testEnv = env as unknown as TestEnv;

function harnessFor(label: string): AgentHarness {
  return createAgentHarness({
    worker,
    env: testEnv,
    tenant: "$TENANT",
    identity: {
      key: `$TENANT:${label}:${crypto.randomUUID()}`,
      name: "Spec Caller",
      kind: "custom"
    }
  });
}

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Poll until `ready` answers, so a spec waits on the agent rather than a sleep. */
async function until<T>(what: string, ready: () => T | undefined): Promise<T> {
  const deadline = Date.now() + 20_000;
  for (;;) {
    const got = ready();
    if (got !== undefined) return got;
    if (Date.now() >= deadline) throw new Error(`${what}: still waiting`);
    await pause(50);
  }
}

function terminals(harness: AgentHarness, taskId: string): CapturedCallback[] {
  return harness.callbacks.filter(
    (c) => c.taskId === taskId && TERMINAL_CALLBACK_STATES.has(c.state)
  );
}

/** The question a callback carries, on whatever status it rides, or `null`. */
function questionIn(callback: CapturedCallback): HitlRequestData | null {
  const body = callback.body as {
    task?: { status?: { message?: { parts?: { data?: unknown }[] } } };
  };
  for (const part of body.task?.status?.message?.parts ?? []) {
    const data = part.data as HitlRequestData | undefined;
    if (data?.requestId) return data;
  }
  return null;
}

describe("$TENANT", () => {
  it("answers a turn and calls back exactly once", async () => {
    const harness = harnessFor("turn");
    using _ = harness.interceptGate();

    const accepted = await harness.send("echo:hello there");
    const done = await harness.waitForTerminal(accepted.id);
    expect(done.state).toBe("TASK_STATE_COMPLETED");
    expect(done.text).toBe("hello there");

    await pause(300);
    expect(terminals(harness, accepted.id)).toHaveLength(1);
  });

  it("asks the person, and carries on with their answer", async () => {
    const harness = harnessFor("ask");
    using _ = harness.interceptGate();

    const accepted = await harness.send("ask:which one?");
    const question = await until("the question", () => {
      const found = harness.callbacks.find(
        (c) => c.taskId === accepted.id && questionIn(c)
      );
      return found ? (questionIn(found) ?? undefined) : undefined;
    });
    expect(question.questions[0]?.prompt).toBe("which one?");
    await harness.waitForState(accepted.id, "TASK_STATE_INPUT_REQUIRED");

    await harness.answer(
      accepted.id,
      question.requestId,
      { q1: { optionIds: ["q1.o1"] } },
      { words: "Yes" }
    );
    const done = await harness.waitForTerminal(accepted.id);
    expect(done.state).toBe("TASK_STATE_COMPLETED");
    // The person's words, which the model was handed as its next message.
    expect(done.text).toBe("Yes");
  });

  it("fails a turn that errors every time, in this project's words", async () => {
    const harness = harnessFor("boom");
    using _ = harness.interceptGate();

    const accepted = await harness.send("boom");
    const failed = await harness.waitForTerminal(accepted.id);
    expect(failed.state).toBe("TASK_STATE_FAILED");
    // The agent's words, from src/copy.ts: core ships none.
    expect(failed.text).toBe(copy.failed);
  });
});
