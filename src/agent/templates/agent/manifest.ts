import type { AgentSpec, CardSkill } from "../../spec";
import { render } from "../../../shared/templates/render";
import { arrayProp, stringProp } from "../../../shared/templates/text";
import source from "./manifest.ts.tpl";

/**
 * The skill a capability brings to the card, which arrives with it: a card
 * advertising what the agent cannot do is worse than a short one, and one that
 * leaves out what it can is a skill nobody asks for.
 */
const BROWSE: CardSkill = {
  id: "browse",
  name: "Browse the web",
  description:
    "Drive a real browser to read and interact with live web pages, writing code against a session that keeps its tabs, cookies and logins between calls.",
  tags: ["web", "browser"],
  examples: []
};

/** One skill as an element of the card's `skills`, laid out as prettier would. */
const skill = (it: CardSkill): string => {
  const props = [
    stringProp("id", it.id, 6),
    stringProp("name", it.name, 6),
    stringProp("description", it.description, 6),
    arrayProp("tags", it.tags, 6),
    arrayProp("examples", it.examples, 6),
    "      inputModes: []",
    "      outputModes: []",
    "      securityRequirements: []"
  ];
  return `    {\n${props.join(",\n")}\n    }`;
};

/** The skills on the card: the blueprint's, and what each capability brings. */
export const cardSkillsOf = (spec: AgentSpec): readonly CardSkill[] => [
  ...spec.cardSkills,
  ...(spec.capabilities.includes("browser") &&
  !spec.cardSkills.some((it) => it.id === BROWSE.id)
    ? [BROWSE]
    : [])
];

/**
 * `<dir>/manifest.ts`: the agent card.
 *
 * Its skills are the blueprint's and those its capabilities bring, so `skills`
 * is a list whose *number of elements* is computed: it stays composed and
 * arrives as a block. The card's name and description are a block too, because
 * a long description breaks after the colon.
 */
export function manifestTs(spec: AgentSpec): string {
  return render(source, {
    tokens: {
      /**
       * Trailing comma included, and it has to be: a block owns the separators
       * on its own boundaries, because `trailingComma: "none"` has prettier
       * strip a comma before what it reads as the last property, and a comment
       * marker is not a property it can read.
       */
      CARD_IDENTITY: `${[
        stringProp("name", spec.name),
        stringProp("description", spec.description)
      ].join(",\n")},`,
      SKILLS: cardSkillsOf(spec).map(skill).join(",\n")
    }
  });
}
