/** What `npm create dynamicagents` builds. Pure, so the spec needs no process. */
import { HARNESSES, type Harness } from "@/agent/spec";
import { ADAPTERS, type Adapter } from "@/gate/spec";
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
  /** What it runs on: the key its blueprint says it under, and in sentences. */
  runsOn: {
    key: "harness" | "adapter";
    heading: string;
    question: string;
    oneOf: string;
  };
  /** What its blueprint is, with room left on the last line. */
  blueprint: string;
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

const HARNESS: Record<Harness, Named> = {
  think: {
    label: "Think",
    hint: "a Durable Object facet per A2A context, with its own workspace"
  },
  "claude-code": {
    label: "Claude Code",
    hint: "the CLI in a container per A2A context, through AI Gateway"
  },
  codex: {
    label: "Codex",
    hint: "the CLI in a container per A2A context, through AI Gateway"
  }
};

const ADAPTER: Record<Adapter, Named> = {
  slack: {
    label: "Slack",
    hint: "an app in one Slack workspace, in channels and direct messages"
  }
};

const offers = <T extends string>(
  values: readonly T[],
  named: Record<T, Named>
): Offer[] => values.map((value) => ({ value, ...named[value] }));

/** In the order the menu lists them. */
export const KINDS: readonly Kind[] = [
  {
    value: "gate",
    label: "Gate",
    hint: "where people and APIs reach your agents",
    ready: true,
    offers: offers(ADAPTERS, ADAPTER),
    runsOn: {
      key: "adapter",
      heading: "Adapters, for a gate",
      question: "Which adapter should it have?",
      oneOf: "an adapter a gate has"
    },
    blueprint:
      "A blueprint is a .jsonc file saying what the gate is: its name, its address,\n" +
      "its Slack app."
  },
  {
    value: "leader",
    label: "Leader",
    hint: "creates, edits and evaluates a group of agents",
    ready: false,
    about:
      "A leader is a powerful agent that can create, edit and evaluate a group of agents."
  },
  {
    value: "agent",
    label: "Agent",
    hint: "one agent, in a Worker of its own",
    ready: true,
    offers: offers(HARNESSES, HARNESS),
    runsOn: {
      key: "harness",
      heading: "Harnesses, for an agent",
      question: "Which harness should it run on?",
      oneOf: "a harness an agent runs on"
    },
    blueprint:
      "A blueprint is a .jsonc file saying what the agent is: its name, its card,\n" +
      "its soul, its model."
  }
];

/** The kinds that can be built, which are the ones a blueprint describes. */
export const READY = KINDS.filter((kind) => kind.ready);

/** The kind a command-line argument names, in any case. */
export const kindOf = (arg: string): Kind | undefined =>
  KINDS.find((kind) => kind.value === arg.toLowerCase());
