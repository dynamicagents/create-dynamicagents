/** A gate's name, and what it has to satisfy. Pure, so the spec needs no process. */

/**
 * Lowercase words joined by single dashes, the first starting with a letter.
 *
 * The name is the Worker's, a label of its `workers.dev` host, the start of each
 * Workflow's name, the Artifacts namespace, the npm project's name and a
 * directory, and this is what all of them accept. Unlike a tenant id, nothing in
 * the generated code is named after it, so a later word may start with a digit.
 */
export const GATE_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;

export const GATE_NAME_MIN = 2;
/** An agent's limit too. `./files.spec.ts` holds the longest Workflow name to Cloudflare's 64. */
export const GATE_NAME_MAX = 32;

/** Why a gate cannot be called `input`, or `undefined` when it can. */
export function validateGateName(input: string): string | undefined {
  const value = input.trim();
  if (value.length < GATE_NAME_MIN || value.length > GATE_NAME_MAX) {
    return `Between ${GATE_NAME_MIN} and ${GATE_NAME_MAX} characters.`;
  }
  return GATE_NAME_RE.test(value)
    ? undefined
    : "Lowercase words of letters and digits joined by single dashes, starting with a letter, like `acme-gate`.";
}
