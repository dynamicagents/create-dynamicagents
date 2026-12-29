import { describe, expect, it } from "vitest";
import {
  ADDRESS_RE,
  addressProblem,
  hostOf,
  nameMismatch,
  onWorkersDev
} from "./address";

/**
 * The one address agents trust a gate by. `workers.dev` belongs to everybody, so
 * a gate may be a child of it, under its own account's name, and never the root.
 */

describe("addressProblem", () => {
  it.each([
    "https://acme-gate.acme.workers.dev",
    "https://agents.example.com",
    "https://example.com",
    "https://a.b.c.example.co.uk",
    "https://xn--bcher-kva.example",
    // Domains of their own, whatever they contain.
    "https://workers.dev.example.com",
    "https://notworkers.dev"
  ])("takes %s", (address) => {
    expect(addressProblem(address)).toBeUndefined();
    // Exactly what gates-core compares an address with.
    expect(new URL(address).origin).toBe(address);
  });

  it.each([
    ["the root everybody shares", "https://workers.dev", /everybody's/],
    ["an account's own host", "https://acme.workers.dev", /account's/],
    ["a deeper child", "https://a.b.acme.workers.dev", /account's/],
    ["http", "http://agents.example.com", /https:\/\//],
    ["no scheme", "agents.example.com", /https:\/\//],
    ["a trailing slash", "https://agents.example.com/", /slash/],
    ["a path", "https://agents.example.com/gate", /after the host/],
    ["a query", "https://agents.example.com?a=b", /after the host/],
    ["a port", "https://agents.example.com:8443", /port/],
    ["a capital", "https://Agents.example.com", /lowercase/],
    ["credentials", "https://me@agents.example.com", /domain/],
    ["an address of numbers", "https://192.0.2.1", /domain/],
    ["one word", "https://localhost", /domain/],
    ["a trailing dot", "https://agents.example.com.", /domain/],
    ["the root with a trailing dot", "https://workers.dev.", /domain/],
    ["spaces around it", " https://agents.example.com", /https:\/\//]
  ])("refuses %s, saying what to write", (_, address, says) => {
    expect(addressProblem(address)).toMatch(says);
    expect(ADDRESS_RE.test(address)).toBe(false);
  });
});

describe("nameMismatch", () => {
  it("holds a workers.dev address to the Worker's own name", () => {
    expect(
      nameMismatch("https://acme-gate.acme.workers.dev", "acme-gate")
    ).toBeUndefined();
    expect(
      nameMismatch("https://other.acme.workers.dev", "acme-gate")
    ).toContain("`https://acme-gate.acme.workers.dev`");
  });

  it("asks nothing of a domain of its own", () => {
    expect(
      nameMismatch("https://agents.example.com", "acme-gate")
    ).toBeUndefined();
  });
});

it("tells where an address is", () => {
  expect(hostOf("https://agents.example.com")).toBe("agents.example.com");
  expect(onWorkersDev("https://acme-gate.acme.workers.dev")).toBe(true);
  expect(onWorkersDev("https://notworkers.dev")).toBe(false);
});
