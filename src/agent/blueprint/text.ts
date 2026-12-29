/**
 * The rules a card's text is held to, and the words it is refused in: its name
 * and description are written into a TypeScript string literal, the README and
 * the agent card, where a line break is a heading or a paragraph cut in two.
 */
import { ONE_LINE } from "../../shared/blueprint/fields";

/** The longest one-line description worth putting on an agent card. */
export const DESCRIPTION_MAX = 200;

/** Why `value` is not one line, or `undefined` when it is. */
export function lineBreakProblem(value: string): string | undefined {
  return ONE_LINE.test(value.trim())
    ? undefined
    : "One line, with no line breaks: it goes on the agent's card and into its source.";
}

/** Why `value` is not one line of a card's description, or `undefined`. */
export function oneLineProblem(value: string): string | undefined {
  const problem = lineBreakProblem(value);
  if (problem !== undefined) return problem;
  if (value.trim().length > DESCRIPTION_MAX) {
    return `At most ${DESCRIPTION_MAX} characters: it goes on the agent's card. Say the rest in its soul.`;
  }
  return undefined;
}
