/** The kinds a blueprint describes. One today, and the CLI's first question. */
export const KINDS = ["agent"] as const;

export type BlueprintKind = (typeof KINDS)[number];
