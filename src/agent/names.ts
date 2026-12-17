/**
 * The tenant id, what it has to satisfy, and everything derived from it.
 * Pure, so the spec needs no process.
 */
import type { AgentNames, Harness } from "./spec";

/**
 * A tenant id: lowercase words joined by single dashes, each word starting
 * with a letter.
 *
 * Narrow on purpose. The id becomes a directory name, a PascalCase class name,
 * a Durable Object binding, a Workflow name and an npm-safe project name, and
 * the intersection of what all of those accept is this.
 *
 * A word starts with a letter so that its capital marks it in every derived
 * name, and each derived name reads back to one id: `release-2` and `release2`
 * would both be `Release2`, and two agents merged into one project would
 * declare the same classes.
 */
export const TENANT_RE = /^[a-z][a-z0-9]*(?:-[a-z][a-z0-9]*)*$/;

export const TENANT_MIN = 2;
/** The longest derived names, the workflow's and the bucket's, stay inside Cloudflare's limits at this length: `names.spec.ts` holds them. */
export const TENANT_MAX = 32;

/**
 * Tenant ids the generated code could not declare at all.
 *
 * `definition.ts` writes `export const <camelCase> = defineAgent(…)`, so a
 * camelCase form that is a reserved word is a project that does not parse: a
 * syntax error in a file the dev never wrote, which is worse than a refusal
 * where the id was written.
 *
 * Only a one-word id can reach this: a reserved word has no capital in it.
 */
const LANGUAGE = new Set([
  "arguments",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "debugger",
  "default",
  "delete",
  "do",
  "else",
  "enum",
  "eval",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "function",
  "if",
  "implements",
  "import",
  "in",
  "instanceof",
  "interface",
  "let",
  "new",
  "null",
  "package",
  "private",
  "protected",
  "public",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "var",
  "void",
  "while",
  "with",
  "yield"
]);

/**
 * Tenant ids whose derived names would land on an identifier a generated
 * module already has in scope, and the name each one would collide with.
 *
 * `a2a` is the one that reads like a joke and is not: `src/index.ts` imports
 * the agent's definition as `a2a` and then writes `const a2a =
 * createA2AWorker(…)`. `task` generates `class TaskHost extends TaskHost`.
 * Neither project parses, and neither is caught by the set above: these are
 * not words the language reserves, they are names the templates happen to
 * import.
 *
 * So this is derived data rather than judgement. `names.spec.ts` parses every
 * module of every shape a project takes with the TypeScript compiler, reads
 * what each module has in scope, its imports, its declarations and the globals
 * it reaches, and every run of words in those names, instantiates each derived
 * name against them, and fails if this map has fallen behind in either
 * direction. A template that imports something new is caught there rather
 * than by the dev who typed the id.
 */
export const COLLIDES = new Map([
  ["a2a", "a2a"],
  ["create-a2-a-worker", "createA2AWorker"],
  ["define-agent", "defineAgent"],
  ["handle-artifact-route", "handleArtifactRoute"],
  ["host-manifest", "hostManifest"],
  ["manifest", "manifest"],
  ["step", "StepAgent"],
  ["task", "TaskHost"]
]);

/**
 * A model id as the catalogue spells one, which is what `think` takes: a Workers
 * AI `@cf/<org>/<model>`, or the `<provider>/<model>` AI Gateway reaches another
 * provider's model by. The shape only, so a provider AI Gateway does not know
 * passes here and fails on the agent's first turn.
 */
export const MODEL_ID_RE =
  /^(@cf\/)?[a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*$/;

/**
 * A model id as a CLI's provider spells one, which is what `claude-code` and
 * `codex` take: `claude-opus-5-5`, `gpt-6-luna`. No `/`, since the CLI talks to
 * its own provider and names no other.
 */
export const PROVIDER_MODEL_ID_RE = /^[a-z0-9][a-z0-9._-]*$/;

/** Why a tenant id was refused, or `undefined` when it is usable. */
export function validateTenant(input: string): string | undefined {
  const value = input.trim();
  if (value === "") return "Name it something.";
  if (value.length < TENANT_MIN || value.length > TENANT_MAX) {
    return `Between ${TENANT_MIN} and ${TENANT_MAX} characters.`;
  }
  if (!TENANT_RE.test(value)) {
    return "Lowercase words of letters and digits joined by single dashes, each word starting with a letter, like `support`, `release-notes` or `agent2`.";
  }
  const camel = camelCase(value);
  if (LANGUAGE.has(camel)) {
    return `\`${value}\` is a name JavaScript will not let the generated code declare. Pick another.`;
  }
  const collision = COLLIDES.get(value);
  if (collision !== undefined) {
    return `\`${value}\` would generate \`${collision}\`, which a generated module already has by that name. Pick another.`;
  }
  return undefined;
}

/** Why a model id will not do on `harness`, or `undefined` when it looks like one. */
export function validateModelId(
  harness: Harness,
  input: string
): string | undefined {
  const value = input.trim();
  if (value === "") return "Name a model.";
  if (harness === "think") {
    return MODEL_ID_RE.test(value)
      ? undefined
      : "On `think` a model id is a catalogue slug, `<provider>/<model>`, or `@cf/<org>/<model>` for Workers AI.";
  }
  return PROVIDER_MODEL_ID_RE.test(value)
    ? undefined
    : `On \`${harness}\` a model id is its provider's own, like \`${harness === "codex" ? "gpt-6-luna" : "claude-opus-5-5"}\`: no provider in front of it.`;
}

const words = (tenant: string): string[] => tenant.split("-");

/** The name on the agent card, from the tenant id: `release-notes` → `Release Notes`. */
export const displayName = (tenant: string): string =>
  words(tenant)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const pascalCase = (tenant: string): string =>
  words(tenant)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join("");

const camelCase = (tenant: string): string => {
  const [first, ...rest] = words(tenant);
  return (
    (first ?? "") +
    rest.map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")
  );
};

/**
 * Every name a generated project derives from its tenant id.
 *
 * A host's and a step agent's Durable Object binding is named as its class,
 * which is what lets the host name its own binding and a merge leave both
 * alone. A CLI session's binding is SCREAMING_CASE because its egress names it
 * as `self`, a value read at run time rather than a class.
 *
 * The workflow and the bucket are named for the project, which is the tenant
 * when it is generated: a workflow's name is unique across the Cloudflare
 * account, and a merged project keeps the one it already has.
 */
export function names(tenant: string): AgentNames {
  const pascal = pascalCase(tenant);
  const screaming = tenant.replace(/-/g, "_").toUpperCase();
  return {
    tenant,
    pascal,
    camel: camelCase(tenant),
    screaming,
    dir: `src/agents/${tenant}`,
    hostClass: `${pascal}Host`,
    agentClass: `${pascal}Agent`,
    sessionClass: `${pascal}Session`,
    sessionBinding: `${screaming}_SESSION`,
    egressClass: `${pascal}Egress`,
    workflowName: `${tenant}-one-step-workflow`,
    bucketName: `${tenant}-sandbox-backups`
  };
}
