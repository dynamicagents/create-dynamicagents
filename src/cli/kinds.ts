/** What `npm create dynamicagents` builds. Pure, so the spec needs no process. */
import { HARNESS_OFFERS } from "@/agent/offer/harnesses";
import { ADAPTER_OFFERS } from "@/gate/offer/adapters";
import type { BlueprintKind } from "@/shared/blueprint/kinds";

interface Named {
  label: string;
  /** Shown beside the option the menu has focused. */
  hint: string;
}

/** One answer to the second question: a harness, or an adapter. */
export interface Offer extends Named {
  /** What a user types: `npm create dynamicagents@latest <kind> <value>`. */
  value: string;
}

/** A kind this CLI builds, from a blueprint of the same name. */
export interface ReadyKind extends Named {
  /** What a user types: `npm create dynamicagents@latest <value>`. */
  value: BlueprintKind;
  ready: true;
  /** What one can run on, which is the second question. */
  offers: readonly Offer[];
}

/**
 * A kind it does not build yet: picking one says so and exits, and
 * `src/cli/messages.ts` has the words.
 */
export interface PlannedKind extends Named {
  value: string;
  ready: false;
  /** What it is, shown once it is picked. */
  about: string;
}

export type Kind = ReadyKind | PlannedKind;

const GATE: ReadyKind = {
  value: "gate",
  label: "Gate",
  hint: "where people and APIs reach your agents",
  ready: true,
  offers: ADAPTER_OFFERS
};

const LEADER: PlannedKind = {
  value: "leader",
  label: "Leader",
  hint: "creates, edits and evaluates a group of agents",
  ready: false,
  about:
    "A leader is a powerful agent that can create, edit and evaluate a group of agents."
};

const AGENT: ReadyKind = {
  value: "agent",
  label: "Agent",
  hint: "one agent, in a Worker of its own",
  ready: true,
  offers: HARNESS_OFFERS
};

export const KINDS: readonly Kind[] = [GATE, LEADER, AGENT];

/** The kinds that can be built, which are the ones a blueprint describes. */
export const READY: readonly ReadyKind[] = [GATE, AGENT];

/** The kind a command-line argument names, in any case. */
export const kindOf = (arg: string): Kind | undefined =>
  KINDS.find((kind) => kind.value === arg.toLowerCase());
