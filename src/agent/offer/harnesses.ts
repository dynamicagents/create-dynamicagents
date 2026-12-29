/**
 * The harnesses the CLI offers, as its second question, once the kind is an
 * agent. Data, so `--help` and the menu read one list.
 *
 * Here rather than in `src/agent/spec.ts` because these are words put in front
 * of somebody, which nothing a template writes reads.
 */
import type { Harness } from "@/agent/spec";

export interface HarnessOffer {
  value: Harness;
  label: string;
  /** One line in the menu. */
  hint: string;
}

export const HARNESS_OFFERS: readonly HarnessOffer[] = [
  {
    value: "think",
    label: "Think",
    hint: "a Durable Object facet per A2A context, with its own workspace"
  },
  {
    value: "claude-code",
    label: "Claude Code",
    hint: "the CLI in a container per A2A context, through AI Gateway"
  },
  {
    value: "codex",
    label: "Codex",
    hint: "the CLI in a container per A2A context, through AI Gateway"
  }
];

/** The offer named `value`, or `undefined` for one this does not make. */
export const harnessOf = (value: string): HarnessOffer | undefined =>
  HARNESS_OFFERS.find((offer) => offer.value === value);
