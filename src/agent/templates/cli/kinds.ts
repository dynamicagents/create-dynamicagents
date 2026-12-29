/**
 * What tells Claude Code and Codex apart in a generated project: the names
 * each one's harness exports. Every CLI template is one file for both, and
 * these are its tokens, so a third CLI is a row here and nothing else.
 */
import type { CliHarness } from "@/agent/spec";

export interface CliKind {
  /** As people read it. */
  label: string;
  /** The harness's subpath, `@dynamicagents/agents-harnesses/<harness>`, and the adapter id. */
  harness: CliHarness;
  /** The harness the step agent runs. */
  harnessFn: string;
  /** The harness's session base class, imported under `<it>Base`. */
  sessionBase: string;
  /** The egress rule that reaches the CLI's model through AI Gateway. */
  egressFn: string;
  /** The daemon's driver, from the harness's `/daemon` subpath. */
  driverFn: string;
  /** The host the CLI calls for its model, which the egress intercepts. */
  placeholderHost: string;
  /** The `build_vars` key the `Dockerfile` installs this CLI at. */
  versionVar: string;
  /** The harness's export of the version it verified. */
  verified: string;
  /** What moves a family to its newest model, as the generated comment names it. */
  familyMovesWith: string;
}

export const CLI_KINDS: Record<CliHarness, CliKind> = {
  "claude-code": {
    label: "Claude Code",
    harness: "claude-code",
    harnessFn: "claudeCodeHarness",
    sessionBase: "ClaudeCodeSession",
    egressFn: "claudeCodeEgress",
    driverFn: "claudeCodeDriver",
    placeholderHost: "ANTHROPIC_PLACEHOLDER_HOST",
    versionVar: "CLAUDE_CODE_VERSION",
    verified: "VERIFIED_CLAUDE_CODE_VERSION",
    familyMovesWith: "`CLAUDE_CODE_VERSION` in `wrangler.jsonc`"
  },
  codex: {
    label: "Codex",
    harness: "codex",
    harnessFn: "codexHarness",
    sessionBase: "CodexSession",
    egressFn: "codexEgress",
    driverFn: "codexDriver",
    placeholderHost: "OPENAI_PLACEHOLDER_HOST",
    versionVar: "CODEX_VERSION",
    verified: "VERIFIED_CODEX_VERSION",
    familyMovesWith: "`@dynamicagents/agents-harnesses`"
  }
};
