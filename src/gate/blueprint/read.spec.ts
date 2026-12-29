import { describe, expect, it } from "vitest";
import { blueprintFor as agentBlueprint } from "@/agent/fixtures";
import { blueprintFor, maximalBlueprint } from "@/gate/fixtures";
import { withValue } from "@/shared/testing/blueprint";
import { readBlueprint } from "./read";
import { specOf } from "./to-spec";

/**
 * What a gate's blueprint has to agree with, and what a person is told where it
 * doesn't. How any blueprint is read, and where a problem is placed, is
 * `src/shared/blueprint/read.ts`'s, held by an agent's `read.spec.ts`.
 */

const problemsOf = (
  blueprint: Record<string, unknown>
): Record<string, string> => {
  const read = readBlueprint(JSON.stringify(blueprint, null, 2), "slack");
  return read.ok
    ? {}
    : Object.fromEntries(read.problems.map((p) => [p.path, p.message]));
};

describe("readBlueprint", () => {
  it("refuses an agent's blueprint, saying what each is for", () => {
    const problems = problemsOf(agentBlueprint("think", "support", false));
    expect(problems.kind).toBe(
      "This blueprint creates an `agent`, and this command creates a `gate`."
    );
  });

  it("refuses an adapter there is none of", () => {
    const problems = problemsOf({ ...blueprintFor("slack"), adapter: "teams" });
    expect(problems.adapter).toContain("`teams` is not an adapter");
    expect(problems.adapter).toContain('"adapter": "slack"');
  });

  it("holds an address on workers.dev to the gate's name", () => {
    const blueprint = {
      ...blueprintFor("slack"),
      address: "https://my-gate.acme.workers.dev"
    };
    expect(problemsOf(blueprint).address).toContain(
      "`https://acme-gate.acme.workers.dev`"
    );
  });

  it("says one thing of a name and an address that are both wrong", () => {
    // Which of the two disagrees is only worth asking once each is right.
    const problems = problemsOf({
      ...blueprintFor("slack"),
      name: "Acme",
      address: "https://workers.dev"
    });
    expect(Object.keys(problems)).toEqual(["name", "address"]);
    expect(problems.address).toContain("everybody's");
  });

  it("says where to find an id somebody gave a name for", () => {
    const problems = problemsOf({
      ...blueprintFor("slack"),
      slack: { appName: "Acme", teamId: "acme", adminChannelId: "#admin" }
    });
    expect(problems["slack.teamId"]).toContain("app.slack.com/client/");
    expect(problems["slack.adminChannelId"]).toContain("About tab");
  });

  it("refuses an effort on a model that takes none", () => {
    const problems = problemsOf(
      withValue(blueprintFor("slack"), ["builtins", "admin", "model"], {
        id: "anthropic/claude-opus-5.5",
        effort: "high"
      })
    );
    expect(Object.keys(problems)).toEqual(["builtins.admin.model.effort"]);
  });
});

describe("specOf", () => {
  const read = readBlueprint(
    JSON.stringify({
      ...maximalBlueprint("slack"),
      slack: {
        appName: "  Acme Agents ",
        teamId: "T0123456789",
        adminChannelId: "C0123456789"
      }
    }),
    "slack"
  );
  if (!read.ok) throw new Error("expected a blueprint");
  const spec = specOf(read.blueprint);

  it("keeps a text without the space around it", () => {
    expect(spec.slack.appName).toBe("Acme Agents");
  });

  it("leaves out what the blueprint does, rather than undefined", () => {
    expect("avatarModel" in spec.builtins.admin).toBe(true);
    const bare = readBlueprint(JSON.stringify(blueprintFor("slack")), "slack");
    if (!bare.ok) throw new Error("expected a blueprint");
    const { admin, onboarding } = specOf(bare.blueprint).builtins;
    expect(Object.keys(admin)).toEqual(["model"]);
    expect(Object.keys(onboarding)).toEqual(["model"]);
  });
});
