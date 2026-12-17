import { describe, expect, it } from "vitest";
import { blueprintFor } from "../fixtures";
import type { Harness } from "../spec";
import { formatProblem, readBlueprint, type Problem } from "./read";

/**
 * A blueprint, read: every problem at once, each with its path and the line and
 * column it is at, so a person or an agent fixes them all in one pass.
 */

const problemsOf = (
  blueprint: Record<string, unknown>,
  harness: Harness = blueprint.harness as Harness
): Problem[] => {
  const read = readBlueprint(JSON.stringify(blueprint, null, 2), {
    kind: "agent",
    harness
  });
  return read.ok ? [] : read.problems;
};

const paths = (problems: Problem[]): string[] =>
  problems.map((problem) => problem.path);

describe("readBlueprint", () => {
  it("reads comments and trailing commas", () => {
    const text = [
      "// a person's note",
      "{",
      ...JSON.stringify(blueprintFor("think", "support", false), null, 2)
        .split("\n")
        .slice(1, -1)
        .map((line) => `  /* kept */ ${line.trimStart()}`),
      "  ,",
      "}"
    ].join("\n");
    // The last element gets a trailing comma of its own.
    const read = readBlueprint(text.replace(/\n {2},\n}$/, ",\n}"), {
      kind: "agent",
      harness: "think"
    });
    expect(read.ok ? [] : read.problems).toEqual([]);
  });

  it("says where a file that is not JSONC stops parsing", () => {
    const read = readBlueprint('{\n  "name": "support"\n  "kind": "agent"\n}', {
      kind: "agent",
      harness: "think"
    });
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.problems[0]).toMatchObject({ line: 3, column: 3 });
    expect(read.problems[0]!.message).toContain("Not valid JSONC");
  });

  it("refuses a blueprint for another harness, saying which command it is for", () => {
    const problems = problemsOf(
      blueprintFor("think", "support", false),
      "codex"
    );
    expect(paths(problems)).toEqual(["harness"]);
    expect(problems[0]!.message).toContain("`think`");
    expect(problems[0]!.message).toContain("--init-blueprint");
  });

  it("names a key it does not take, at the key", () => {
    // A capability on the wrong harness is one: `github` is a CLI's.
    const blueprint = blueprintFor("think", "support", false);
    const problems = problemsOf({
      ...blueprint,
      capabilities: { browser: false, github: true }
    });
    expect(paths(problems)).toEqual(["capabilities.github"]);
    expect(problems[0]!.message).toContain("no such key");
  });

  it("reports every problem at once, in the order of the file", () => {
    const blueprint = blueprintFor("claude-code", "Support Agent", false);
    const problems = problemsOf({
      ...blueprint,
      card: {
        ...(blueprint.card as object),
        description: "Two\nlines."
      },
      model: { id: "anthropic/claude-opus-5.5", effort: "huge" }
    });
    expect(paths(problems)).toEqual([
      "name",
      "card.description",
      "model.id",
      "model.effort"
    ]);
    const lines = problems.map((problem) => problem.line);
    expect(lines).toEqual([...lines].sort((a, b) => a - b));
  });

  it("holds the Definition to what core will store", () => {
    const blueprint = blueprintFor("think", "support", false);
    const problems = problemsOf({
      ...blueprint,
      definition: {
        soul: "You answer.",
        skills: [
          { name: "cite", files: [{ path: "notes.md", content: "x" }] },
          { name: "cite", files: [{ path: "SKILL.md", content: "x" }] }
        ],
        mcpServers: [
          { name: "a", url: "http://example.com/mcp", transport: "sse" },
          {
            name: "b",
            url: "https://user:secret@example.com/mcp",
            transport: "sse"
          }
        ]
      }
    });
    expect(paths(problems)).toEqual([
      "definition.skills",
      "definition.skills[0].files",
      "definition.mcpServers[0].url",
      "definition.mcpServers[1].url"
    ]);
  });

  it("takes an effort on think only for an openai model", () => {
    const blueprint = blueprintFor("think", "support", false);
    expect(
      paths(
        problemsOf({
          ...blueprint,
          model: { id: "anthropic/claude-opus-5.5", effort: "high" }
        })
      )
    ).toEqual(["model.effort"]);
  });

  it("keeps a compaction's recent tail below its threshold", () => {
    const blueprint = blueprintFor("think", "support", false);
    expect(
      paths(
        problemsOf({
          ...blueprint,
          compaction: { afterTokens: 1000, keepRecentTokens: 1000 }
        })
      )
    ).toEqual(["compaction.keepRecentTokens"]);
  });

  it("says when a field is missing rather than wrong", () => {
    const { model: _model, ...rest } = blueprintFor("codex", "support", false);
    const problems = problemsOf(rest);
    expect(paths(problems)).toEqual(["model"]);
    expect(problems[0]!.message).toContain("Missing");
  });

  it("refuses a tenant id the generated code could not carry", () => {
    const problems = problemsOf(blueprintFor("think", "task", false));
    expect(paths(problems)).toEqual(["name"]);
    expect(problems[0]!.message).toContain("TaskHost");
  });
});

describe("formatProblem", () => {
  it("puts the file, the place and the path first, as an editor links them", () => {
    expect(
      formatProblem("agent.think.blueprint.jsonc", {
        path: "card.description",
        line: 12,
        column: 18,
        message: "Write one line."
      })
    ).toBe(
      "agent.think.blueprint.jsonc:12:18 card.description: Write one line."
    );
  });
});
