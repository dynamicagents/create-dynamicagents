/**
 * The rules a blueprint's free text is held to, and the words it is refused
 * in. Beside `./schema.ts` rather than in it because `./starter.ts` writes the
 * placeholder this refuses.
 */

/**
 * What a starter writes where only its author can say what goes, and what the
 * validator refuses until somebody has.
 */
export const PLACEHOLDER = "TODO:";

/** The longest one-line description worth putting on an agent card. */
export const DESCRIPTION_MAX = 200;

/**
 * Every line terminator JavaScript knows, which is what makes "one line" a rule
 * rather than a hope.
 *
 * A card's name and description are written into a TypeScript string literal,
 * the README and the agent card, where a line break is a heading or a
 * paragraph cut in two.
 */
const LINE_BREAK = /[\n\r\u2028\u2029]/;

/** The same, as the pattern a JSON Schema states: text with no line break. */
export const ONE_LINE = /^[^\n\r\u2028\u2029]*$/;

/** Why `value` is not one line, or `undefined` when it is. */
export function lineBreakProblem(value: string): string | undefined {
  return LINE_BREAK.test(value.trim())
    ? "One line, with no line breaks: it goes on the agent's card and into its source."
    : undefined;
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
