import { CLI_VERSIONS, COMPATIBILITY_DATE, GH } from "../../../train";
import { isCli, type AgentNames, type AgentSpec } from "../../spec";
import { CLI_KINDS } from "../cli/kinds";
import { render } from "../../../shared/templates/render";
import {
  jsonArrayProp,
  jsonObject,
  quoted
} from "../../../shared/templates/text";
import source from "./wrangler.jsonc.tpl";

/** The secrets a project requires: core's two, and a capability's. */
export const secretsOf = (spec: AgentSpec): string[] => [
  "A2A_SIGNING_KEY",
  "GATE_ORIGINS",
  ...(spec.capabilities.includes("github")
    ? ["GITHUB_TOKEN", "GITHUB_NAME", "GITHUB_EMAIL"]
    : [])
];

/** The `artifacts` property, laid out as prettier lays it out. */
function artifactsProp(tenant: string): string {
  const entries: [string, string][] = [
    ["binding", "ARTIFACTS"],
    ["namespace", tenant]
  ];
  const inline = `  "artifacts": [{ "binding": "ARTIFACTS", "namespace": ${quoted(tenant)} }],`;
  if (inline.length <= 80) return inline;
  return `  "artifacts": [
${jsonObject(entries, 4)}
  ],`;
}

/**
 * `wrangler.jsonc`: this agent's own deployment.
 *
 * Prettier keeps the object expansion a JSONC file is written with, so the
 * layout in `./wrangler.jsonc.tpl` is the layout the project keeps. The
 * comments are the point of the file as much as the values: every one of them
 * states something that fails far from here when it is wrong.
 *
 * The compatibility date and the CLI pins are read from `src/train.ts` here
 * rather than carried on the spec: nothing asks for them, so they are pins,
 * read where they are written.
 */
export function wranglerJsonc(spec: AgentSpec, n: AgentNames): string {
  const cli = isCli(spec.harness);
  const github = spec.capabilities.includes("github");

  const bindings = [
    [n.hostClass, n.hostClass],
    [n.agentClass, n.agentClass],
    ...(cli ? [[n.sessionClass, n.sessionBinding]] : [])
  ]
    .map(([className, name]) =>
      jsonObject(
        [
          ["class_name", className!],
          ["name", name!]
        ],
        6
      )
    )
    .join(",\n");

  const container = (): string => {
    if (!isCli(spec.harness)) return "";
    const kind = CLI_KINDS[spec.harness];
    const vars: [string, string][] = [
      ["DAEMON", spec.tenant],
      [kind.versionVar, CLI_VERSIONS[spec.harness]],
      ...(github
        ? ([
            ["GH_VERSION", GH.version],
            ["GH_SHA256", GH.sha256]
          ] as [string, string][])
        : [])
    ];
    return [
      "    {",
      `      "class_name": ${quoted(n.sessionClass)},`,
      '      "scheduling_policy": "durable_object",',
      '      "images": {',
      '        "app": {',
      '          "dockerfile": "./Dockerfile",',
      '          "build_vars": {',
      vars
        .map(([key, value]) => `            ${quoted(key)}: ${quoted(value)}`)
        .join(",\n"),
      "          }",
      "        }",
      "      },",
      '      "observability": { "logs": { "enabled": true } }',
      "    }"
    ].join("\n");
  };

  return render(source, {
    when: {
      browser: spec.capabilities.includes("browser"),
      cli,
      think: !cli
    },
    tokens: {
      TENANT: spec.tenant,
      COMPATIBILITY_DATE,
      DIR: n.dir,
      SESSION_CLASS: n.sessionClass,
      WORKFLOW_NAME: n.workflowName,
      // The lists that keep a helper, because a long tenant id is what decides
      // their layout: `jsonObject` goes one property per line and
      // `jsonArrayProp` one element per line once the line passes the print
      // width, and `../../formatting.spec.ts` sweeps tenant ids across it.
      DO_BINDINGS: bindings,
      CONTAINER: container(),
      BUCKET: jsonObject(
        [
          ["binding", "SANDBOX_BACKUPS"],
          ["bucket_name", n.bucketName]
        ],
        4
      ),
      /**
       * The tag is static, and is in here anyway: a `$block` cannot stand
       * where the property before it would need a trailing comma, because
       * `trailingComma: "none"` has prettier strip a comma before what it
       * reads as the last property, and a comment is not one. So the block is
       * the whole migration rather than its second line.
       */
      MIGRATION_V1: [
        '      "tag": "v1"',
        jsonArrayProp(
          "new_sqlite_classes",
          [n.hostClass, n.agentClass, ...(cli ? [n.sessionClass] : [])],
          6,
          true
        )
      ].join(",\n"),
      SECRETS: jsonArrayProp("required", secretsOf(spec), 4, true),
      // With its trailing comma, since a property follows it. Inline while it
      // fits, and the object one level in once a long tenant id pushes it out.
      ARTIFACTS: artifactsProp(spec.tenant)
    }
  });
}
