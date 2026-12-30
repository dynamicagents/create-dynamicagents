/** The kinds a blueprint describes, which are the ones this CLI can create. */
export const KINDS = ["agent", "gate"] as const;

export type BlueprintKind = (typeof KINDS)[number];
