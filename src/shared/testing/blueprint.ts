/** Reading and changing a blueprint in a spec, whatever kind it is for. */

type Json = Record<string, unknown>;

/** Set one field of a blueprint, deep: `["card", "skills", 0, "name"]`. */
export function withValue(
  blueprint: Json,
  path: readonly (string | number)[],
  value: unknown
): Json {
  const copy = structuredClone(blueprint);
  let at: Record<string | number, unknown> = copy;
  for (const key of path.slice(0, -1)) {
    at = at[key] as Record<string | number, unknown>;
  }
  at[path.at(-1)!] = value;
  return copy;
}

/** Every field of a blueprint's JSON Schema by its path, those in a list included. */
export function fieldsOf(schema: Json, at = ""): [string, Json][] {
  return Object.entries((schema.properties ?? {}) as Record<string, Json>)
    .map(([key, field]): [string, Json][] => [
      [`${at}${key}`, field],
      ...fieldsOf(field, `${at}${key}.`),
      ...(field.items === undefined
        ? []
        : fieldsOf(field.items as Json, `${at}${key}[].`))
    ])
    .flat();
}

/** A field's description as one line, or `undefined` for one that has none. */
export const descriptionOf = (field: Json): string | undefined =>
  typeof field.description === "string"
    ? field.description.replace(/\s+/g, " ")
    : undefined;

/** The words of a file's comments, however they were wrapped. */
export const commentsIn = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("//"))
    .map((line) => line.replace(/^\/\/\s*/, ""))
    .join(" ")
    .replace(/\s+/g, " ");
