/** npm keeps a manifest's dependency maps sorted, so a generated one's are too. */
export const sorted = (map: Record<string, string>): Record<string, string> =>
  Object.fromEntries(
    Object.entries(map).sort(([a], [b]) => a.localeCompare(b))
  );
