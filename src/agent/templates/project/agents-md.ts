import { MERGE_CAVEAT, mergeSteps } from "@/agent/templates/merge-notes";
import { isCli, type AgentNames, type AgentSpec } from "@/agent/spec";
import { render } from "@/shared/templates/render";
import { markdownText, mdTable } from "@/shared/templates/text";
import { devComment } from "./readme";
import source from "./AGENTS.md.tpl";

/** What the agent runs on, finishing the sentence `It runs on`. */
const HARNESS_LINE = {
  think:
    "Think: each A2A context is a Durable Object facet of the agent, its files in that object's workspace, with no container.",
  "claude-code":
    "Claude Code: each A2A context runs the CLI in a container of its own, reaching its model through AI Gateway.",
  codex:
    "Codex: each A2A context runs the CLI in a container of its own, reaching its model through AI Gateway."
} as const;

/**
 * `AGENTS.md`: how to work in a generated project.
 *
 * No `CLAUDE.md` beside it: current Claude versions read `AGENTS.md` when there
 * is no `CLAUDE.md`, so a second file would only be a pointer that can rot.
 *
 * Every table goes through `mdTable`, which pads columns the way prettier does.
 * The generated project runs `prettier --check .`, so a hand-aligned table
 * would fail its first check.
 */
export function agentsMd(spec: AgentSpec, n: AgentNames): string {
  const cli = isCli(spec.harness);

  const where = mdTable(
    ["You are changing…", "It goes in"],
    [
      [
        "who the agent is when it starts: its soul and MCP servers",
        `\`${n.dir}/defaults.ts\``
      ],
      [
        "the skills it starts with",
        `\`${n.dir}/.agents/skills/\`, then \`npm run skills\``
      ],
      [
        cli
          ? "its model, its container's size, how long a task waits"
          : "its model, when it compacts, how long a task waits",
        `\`${n.dir}/config.ts\``
      ],
      ...(cli
        ? [
            [
              "what its containers reach, and with which credential",
              `\`${n.dir}/egress.ts\``
            ],
            ["what each container's daemon runs", `\`${n.dir}/driver.ts\``]
          ]
        : [["which capabilities it has", `\`${n.dir}/plugins.ts\``]]),
      ["what it advertises to a gate", `\`${n.dir}/manifest.ts\``],
      ["what a person reads when a task ends badly", "`src/copy.ts`"],
      [
        "what the model is told about a domain",
        "the plugin that owns that domain"
      ],
      [
        "cancellation, steering, memory",
        "**`@dynamicagents/agents-core`**, not here"
      ],
      [
        cli
          ? "the session, the container it runs in, its git, its install"
          : "the session, its loop, its recovery",
        "**`@dynamicagents/agents-harnesses`**, not here"
      ]
    ]
  );

  const tests = mdTable(
    ["file", "what it pins"],
    [
      ...(cli
        ? []
        : [
            [
              "`test/turn.spec.ts`",
              "The whole A2A lifecycle on a scripted model: a gate-signed request reaches the host, the workflow runs the agent's session, and the push callback says what happened."
            ]
          ]),
      [
        "`test/wiring.spec.ts`",
        cli
          ? "That the host, the agent, the session and its container agree: which binding, which harness, which egress, and where its disk is kept. That the agent starts, which is where core checks the Definition defaults."
          : "That the host, the agent and the session agree: which binding and which harness. That the agent starts, which is where core checks the Definition defaults."
      ],
      ...(cli
        ? [
            [
              "`test/daemon.spec.ts`",
              "That the container's daemon runs the model `config.ts` names."
            ]
          ]
        : []),
      [
        "`test/edge.spec.ts`",
        "The zero-trust edge with no model involved: the signed card, the JWKS, and what an unauthenticated or wrongly-scoped call gets."
      ],
      [
        "`test/card.spec.ts`",
        "That the card advertises what the agent actually has."
      ],
      ...(cli
        ? []
        : [
            [
              "`test/plugins.spec.ts`",
              "That every installed plugin's bindings exist in `wrangler.jsonc`."
            ]
          ])
    ]
  );

  const merge = mdTable(
    ["file", "what to do"],
    mergeSteps(n.dir).map((step) => [`\`${step.path}\``, step.what])
  );

  return render(source, {
    tokens: {
      TENANT: spec.tenant,
      DIR: n.dir,
      NAME: markdownText(spec.name),
      DEV_COMMENT: devComment(cli),
      HARNESS_LINE: HARNESS_LINE[spec.harness],
      FRAMEWORK_LINE: cli
        ? "the session per context, its container and its egress are [`@dynamicagents/agents-harnesses`][harnesses]'s."
        : "the session per context is [`@dynamicagents/agents-harnesses`][harnesses]'s, the turn [`@cloudflare/think`][think]'s, and optional capabilities [`@dynamicagents/agents-plugins`][plugins]'s.",
      TEST_WORKER_LINE: cli
        ? "`test/worker.ts` is this Worker with each session's container stopped, so a spec reads what a session is configured with rather than running one, and `createAgentHarness` from `@dynamicagents/agents-core/testing` drives a request the way a gate does."
        : "`test/worker.ts` is this Worker with the session's model swapped for a scripted one, and `createAgentHarness` from `@dynamicagents/agents-core/testing` drives a turn the way a gate does.",
      // Every table keeps its helper: `mdTable` pads each cell to its
      // column's width, so the layout depends on the tenant id in it.
      WHERE_TABLE: where,
      TESTS_TABLE: tests,
      MERGE_TABLE: merge,
      MERGE_CAVEAT
    }
  });
}
