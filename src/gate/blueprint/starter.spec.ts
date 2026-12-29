import { describe, expect, it } from "vitest";
import { ADAPTERS } from "@/gate/spec";
import { PLACEHOLDER } from "@/shared/blueprint/fields";
import { schemaUrl, starterFile } from "@/shared/blueprint/starter";
import {
  commentsIn,
  descriptionOf,
  fieldsOf
} from "@/shared/testing/blueprint";
import { version } from "../../../package.json";
import { readBlueprint } from "./read";
import { jsonSchemaOf } from "./schema";
import { starterBlueprint } from "./starter";

/** The starter a gate begins as, held to what an agent's is. */

/** What a person or an agent fills each placeholder with, by its path. */
const FILLED: Record<string, string> = {
  name: "acme-gate",
  address: "https://acme-gate.acme.workers.dev",
  "slack.appName": "Acme Agents",
  "slack.teamId": "T0123456789",
  "slack.adminChannelId": "C0123456789"
};

describe.each(ADAPTERS)("the %s starter", (adapter) => {
  const starter = starterBlueprint(adapter, version);

  it("names the schema it is checked against, at this version", () => {
    expect(starter).toContain(
      `"$schema": "${schemaUrl(version, "gate", adapter)}"`
    );
  });

  it("is refused, naming each placeholder, until it is filled in", () => {
    const read = readBlueprint(starter, adapter);
    if (read.ok) throw new Error("expected a refusal");
    expect(read.problems.map((problem) => problem.path)).toEqual(
      Object.keys(FILLED)
    );
    for (const problem of read.problems) {
      expect(problem.message).toContain("placeholder");
    }
    expect(starter.split(`: "${PLACEHOLDER}`).length - 1).toBe(
      read.problems.length
    );
  });

  it("is accepted once they are filled, comments and all", () => {
    const filled = Object.entries(FILLED).reduce((text, [path, value]) => {
      const key = path.split(".").at(-1);
      return text.replace(
        new RegExp(`"${key}": "${PLACEHOLDER}[^"]*"`),
        `"${key}": "${value}"`
      );
    }, starter);
    const read = readBlueprint(filled, adapter);
    expect(read.ok ? [] : read.problems).toEqual([]);
  });

  it("says above each field what the schema says of it", () => {
    const comments = commentsIn(starter);
    const missing = fieldsOf(jsonSchemaOf(adapter))
      .filter(([, field]) => !comments.includes(descriptionOf(field)!))
      .map(([path]) => path);
    expect(missing).toEqual([]);
  });

  it("tells whoever fills it in how to create from it", () => {
    expect(starter).toContain(
      `npm create dynamicagents@latest gate ${adapter} -- --blueprint ${starterFile("gate", adapter)}`
    );
    expect(starter).toContain("--dry-run");
  });
});
