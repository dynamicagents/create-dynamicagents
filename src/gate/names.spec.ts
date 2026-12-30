import { describe, expect, it } from "vitest";
import { GATE_NAME_MAX, validateGateName } from "./names";

describe("validateGateName", () => {
  it.each([
    "acme-gate",
    "ab",
    "gate-2",
    "a1-2b",
    " acme-gate ",
    "a".repeat(GATE_NAME_MAX)
  ])("takes %j", (name) => {
    expect(validateGateName(name)).toBeUndefined();
  });

  it.each([
    "",
    "a",
    "a".repeat(GATE_NAME_MAX + 1),
    "Acme",
    "2-gates",
    "acme_gate",
    "acme--gate",
    "-acme",
    "acme-",
    "acme.gate",
    "acme gate"
  ])("refuses %j", (name) => {
    expect(validateGateName(name)).toBeDefined();
  });
});
