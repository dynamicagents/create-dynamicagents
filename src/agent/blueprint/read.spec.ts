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

  it("names a harness it does not have as that, not as one to run", () => {
    const problems = problemsOf(
      { ...blueprintFor("think", "support", false), harness: "Think" },
      "think"
    );
    expect(paths(problems)).toEqual(["harness"]);
    expect(problems[0]!.message).toContain("`Think` is not a harness");
    expect(problems[0]!.message).not.toContain("Run it with");
  });

  it("reads a file that starts with a byte order mark", () => {
    const text = `﻿${JSON.stringify(blueprintFor("think", "support", false))}`;
    expect(readBlueprint(text, { kind: "agent", harness: "think" }).ok).toBe(
      true
    );
  });

  it("refuses a key set twice, at the one that would win", () => {
    const blueprint = JSON.stringify(
      blueprintFor("think", "support", false),
      null,
      2
    );
    // The last one is what a parse keeps, valid or not, so both orders fail.
    for (const [first, second] of [
      ["support", "Support Bot"],
      ["Support Bot", "support"]
    ]) {
      const text = blueprint.replace(
        '  "name": "support",',
        `  "name": ${JSON.stringify(first)},\n  "name": ${JSON.stringify(second)},`
      );
      const read = readBlueprint(text, { kind: "agent", harness: "think" });
      expect(read.ok).toBe(false);
      const twice = read.ok
        ? undefined
        : read.problems.find((problem) =>
            /more than once/.test(problem.message)
          );
      expect(twice).toMatchObject({ path: "name", line: 5, column: 3 });
    }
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
      "definition.skills[1].files[0].content",
      "definition.mcpServers[0].url",
      "definition.mcpServers[1].url"
    ]);
  });

  it("refuses a skill core would refuse when the agent starts", () => {
    // `skillProblem` in core's `agent/definition.ts`, through `agents/skills`:
    // what passes here and fails there is a dry run that succeeds and an agent
    // that does not start.
    const skillMd = (name: string) =>
      `---\nname: ${name}\ndescription: Cite the page.\n---\n\nCite it.`;
    const blueprint = blueprintFor("think", "support", false);
    const problems = problemsOf({
      ...blueprint,
      definition: {
        soul: "You answer.",
        skills: [
          {
            name: "cite-pages",
            files: [
              { path: "SKILL.md", content: skillMd("other-name") },
              { path: "notes/a.md", content: "a" },
              { path: "notes/a.md", content: "b" },
              { path: "../outside.md", content: "c" },
              { path: "blob.bin", content: "not base64!", encoding: "base64" }
            ]
          },
          {
            name: "bad--name",
            files: [{ path: "SKILL.md", content: skillMd("bad--name") }]
          },
          {
            name: "no-description",
            files: [
              { path: "SKILL.md", content: "---\nname: no-description\n---\n" }
            ]
          }
        ],
        mcpServers: []
      }
    });
    expect(paths(problems)).toEqual([
      "definition.skills[0].files[0].content",
      "definition.skills[0].files[2].path",
      "definition.skills[0].files[3].path",
      "definition.skills[0].files[4].content",
      "definition.skills[1].name",
      "definition.skills[2].files[0].content"
    ]);
  });

  it("holds a SKILL.md to the YAML core parses it as", () => {
    // Frontmatter a line-by-line reading takes and YAML does not, or the other
    // way round: each is a parse core warns on, and so refuses.
    const skill = (frontmatter: string) => ({
      name: "cite",
      files: [{ path: "SKILL.md", content: `---\n${frontmatter}\n---\n` }]
    });
    const blueprint = blueprintFor("think", "support", false);
    const verdicts = [
      "name: cite\ndescription: Cite sources: name the page.",
      "name: cite\ndescription: [the page]",
      "name: cite\ndescription: '  '",
      "name: cite\nname: cite\ndescription: Cite the page.",
      `name: cite\ndescription: ${"a".repeat(1025)}`,
      "name: cite # the skill's own name\ndescription: Cite the page.",
      'name: cite\ndescription: "Cite sources: name the page."'
    ].map(
      (frontmatter) =>
        problemsOf({
          ...blueprint,
          definition: {
            soul: "You answer.",
            skills: [skill(frontmatter)],
            mcpServers: []
          }
        }).length === 0
    );
    expect(verdicts).toEqual([false, false, false, false, false, true, true]);
  });

  it("takes a SKILL.md whose description is a block scalar", () => {
    const blueprint = blueprintFor("think", "support", false);
    expect(
      problemsOf({
        ...blueprint,
        definition: {
          soul: "You answer.",
          skills: [
            {
              name: "cite",
              files: [
                {
                  path: "SKILL.md",
                  content:
                    "---\nname: cite\ndescription: >\n  Cite the page\n  an answer rests on.\n---\n"
                }
              ]
            }
          ],
          mcpServers: []
        }
      })
    ).toEqual([]);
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
