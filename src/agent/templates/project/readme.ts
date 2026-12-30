import { isCli, type AgentNames, type AgentSpec } from "@/agent/spec";
import { render } from "@/shared/templates/render";
import {
  nameOnGate,
  registrationMessage
} from "@/shared/templates/registration";
import { markdownText, mdTable } from "@/shared/templates/text";
import source from "./README.md.tpl";

/**
 * Beside `npm run dev` in both guides: a CLI project's dev server builds its
 * container image, as a deploy does, which a reader would not guess from a
 * test suite that needs no Docker.
 */
export const devComment = (cli: boolean): string =>
  cli ? "local, with Docker running" : "local";

/** What a reader is told the agent runs on, ending a sentence. */
const HARNESS_PHRASE = {
  think:
    "on Think: a Durable Object facet runs each A2A context, its files in that object's own workspace.",
  "claude-code":
    "on Claude Code: each A2A context runs the CLI in a container of its own, its model reached through AI Gateway.",
  codex:
    "on Codex: each A2A context runs the CLI in a container of its own, its model reached through AI Gateway."
} as const;

/** `README.md`: what this is, how to run it, how to put it in front of people. */
export function readmeMd(spec: AgentSpec, n: AgentNames): string {
  const cli = isCli(spec.harness);
  const github = spec.capabilities.includes("github");

  /**
   * The bullets and sentences that are there only when what they describe is,
   * as phrases rather than `$when` regions: prettier splits a markdown list
   * and inserts blank lines around an `<!-- … -->` between two items, so a
   * region in a `.md.tpl` would reformat the text it holds.
   */
  const capabilities = [
    ...(spec.capabilities.includes("browser")
      ? ["\n- **It reads web pages**, through Browser Rendering."]
      : []),
    ...(github
      ? [
          "\n- **It works on GitHub**, with `git` and `gh`, as the account its token belongs to. The token never reaches its containers."
        ]
      : [])
  ].join("");

  const registration = mdTable(
    ["endpoint", "tenant id"],
    [["`https://<your-worker>/a2a`", `\`${spec.tenant}\``]]
  );

  const files = mdTable(
    ["file", "what it decides"],
    [
      [
        `[\`${n.dir}/defaults.ts\`](${n.dir}/defaults.ts)`,
        "Who the agent is when it first starts: its soul and MCP servers, from your blueprint. It and its people edit them live from there."
      ],
      [
        `[\`${n.dir}/.agents/skills/\`](${n.dir}/.agents/skills)`,
        "The skills it starts with, a folder each, which the `skills` CLI adds and updates there. AGENTS.md has how."
      ],
      [
        `[\`${n.dir}/config.ts\`](${n.dir}/config.ts)`,
        cli
          ? "Its model, the container each A2A context runs in, and how long a task waits on its run."
          : "Its model, when an A2A context's history compacts, and how long a task waits on its run."
      ],
      cli
        ? [
            `[\`${n.dir}/egress.ts\`](${n.dir}/egress.ts)`,
            "What its containers reach as this deployment, and with which credential."
          ]
        : [
            `[\`${n.dir}/plugins.ts\`](${n.dir}/plugins.ts)`,
            "What it can do. One line per capability."
          ],
      [
        `[\`${n.dir}/manifest.ts\`](${n.dir}/manifest.ts)`,
        "What it advertises to a gate."
      ],
      [
        "[`src/copy.ts`](src/copy.ts)",
        "What a person reads when a task ends badly."
      ]
    ]
  );

  return render(source, {
    tokens: {
      NAME: markdownText(spec.name),
      DESCRIPTION: markdownText(spec.description),
      TENANT: spec.tenant,
      HARNESS_PHRASE: HARNESS_PHRASE[spec.harness],
      CAPABILITIES: capabilities,
      MODEL_ID: spec.model.id,
      GITHUB_SECRETS: github
        ? " Its GitHub account's token goes in `GITHUB_TOKEN`, and its name and email in `GITHUB_NAME` and `GITHUB_EMAIL`."
        : "",
      // The paragraph before the registration, with the Docker note in front of
      // it for a project with a container: a token, since a region in a
      // `.md.tpl` would be reformatted by prettier.
      REGISTER_LEAD: `${cli ? "Deploying builds its container image, as `npm run dev` does, so both need a running Docker daemon. `npm test` does not.\n\n" : ""}Then register the agent with your gate:`,
      DEV_COMMENT: devComment(cli),
      // Both tables keep their helper: `mdTable` pads every cell to its
      // column's width, so the layout depends on the tenant id in it.
      REGISTRATION: registration,
      REGISTRATION_MESSAGE: registrationMessage({
        name: nameOnGate(spec.tenant),
        tenant: spec.tenant,
        host: `${spec.tenant}.<your-account>.workers.dev`
      }),
      FILES_TABLE: files
    }
  });
}
