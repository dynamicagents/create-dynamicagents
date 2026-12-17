/**
 * What tells Claude Code and Codex apart in a generated project: the names
 * each one's plugin exports. Every CLI template is one file for both, and
 * these are its tokens, so a third CLI is a row here and nothing else.
 */
import type { CliHarness } from "../../spec";

export interface CliKind {
  /** As people read it. */
  label: string;
  /** The plugin subpath, `@dynamicagents/agents-plugins/<plugin>`, and the adapter id. */
  plugin: CliHarness;
  /** The harness the step agent runs. */
  harnessFn: string;
  /** The plugin's session base class, imported under `<it>Base`. */
  sessionBase: string;
  /** The egress rule that reaches the CLI's model through AI Gateway. */
  egressFn: string;
  /** The daemon's driver, from the plugin's `/daemon` subpath. */
  driverFn: string;
  /** The host the CLI calls for its model, which the egress intercepts. */
  placeholderHost: string;
  /** The `build_vars` key the `Dockerfile` installs this CLI at. */
  versionVar: string;
  /** The plugin's export of the version it verified. */
  verified: string;
}

export const CLI_KINDS: Record<CliHarness, CliKind> = {
  "claude-code": {
    label: "Claude Code",
    plugin: "claude-code",
    harnessFn: "claudeCodeHarness",
    sessionBase: "ClaudeCodeSession",
    egressFn: "claudeCodeEgress",
    driverFn: "claudeCodeDriver",
    placeholderHost: "ANTHROPIC_PLACEHOLDER_HOST",
    versionVar: "CLAUDE_CODE_VERSION",
    verified: "VERIFIED_CLAUDE_CODE_VERSION"
  },
  codex: {
    label: "Codex",
    plugin: "codex",
    harnessFn: "codexHarness",
    sessionBase: "CodexSession",
    egressFn: "codexEgress",
    driverFn: "codexDriver",
    placeholderHost: "OPENAI_PLACEHOLDER_HOST",
    versionVar: "CODEX_VERSION",
    verified: "VERIFIED_CODEX_VERSION"
  }
};
