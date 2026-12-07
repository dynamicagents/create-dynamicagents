/**
 * The capabilities the scaffold can install — one of the two menus `./` holds,
 * read by `src/cli.ts` and by nothing a template writes. Pure, so the spec
 * needs no process.
 *
 * A capability is only offered when this CLI can write **all** of it, in every
 * blueprint: the line in `plugins.ts`, the binding in `wrangler.jsonc`, and,
 * where the blueprint's card advertises what its agent does with it, the skill
 * on the card. `coding-cli`'s card advertises the task, not the tools its
 * parent has of its own, so the browser adds no skill there. A plugin declares
 * the bindings it needs and core checks them when the agent starts, so
 * installing one without its binding is an agent that throws on its first
 * request rather than a missing feature.
 *
 * That is why `browser` is alone here. The rest of `@dynamicagents/agents-plugins` —
 * a container workspace, git and pull requests, a scratchpad, Claude Code —
 * wants a container, a Dockerfile, credentials and an egress policy, which is a
 * blueprint of its own rather than a line in this list.
 */
import type { Capability } from "../spec";

export interface CapabilityOption {
  value: Capability;
  label: string;
  hint: string;
}

export const CAPABILITIES: readonly CapabilityOption[] = [
  {
    value: "browser",
    label: "Drive a browser",
    hint: "@dynamicagents/agents-plugins/browser — needs the BROWSER and LOADER bindings"
  }
];
