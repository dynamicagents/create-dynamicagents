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
 * A description is written into a TypeScript string literal, a markdown table
 * cell and the agent card. In the first of those a raw newline does not parse;
 * in the second it ends the table.
 */
const LINE_BREAK = /[\n\r\u2028\u2029]/;

/** Why `value` is not one line of a card, or `undefined` when it is. */
export function oneLineProblem(value: string): string | undefined {
  const trimmed = value.trim();
  if (LINE_BREAK.test(trimmed)) {
    return "One line, with no line breaks: it goes on the agent's card and into its source.";
  }
  if (trimmed.length > DESCRIPTION_MAX) {
    return `At most ${DESCRIPTION_MAX} characters: it goes on the agent's card. Say the rest in its soul.`;
  }
  return undefined;
}
