import { describe, expect, it } from "vitest";
import { applyEdits, modify } from "jsonc-parser";
import { HARNESSES, type Harness } from "../spec";
import { readBlueprint } from "./read";
import { jsonSchemaOf } from "./schema";
import { starterBlueprint } from "./starter";
import { PLACEHOLDER } from "../../shared/blueprint/fields";
import { schemaUrl, starterFile } from "../../shared/blueprint/starter";
import { version } from "../../../package.json";

/**
 * The starter a blueprint begins as: written for a person or a coding agent to
 * fill in, so every field is in it with what it takes said above it, and it is
 * refused, placeholder by placeholder, until somebody has filled it in.
 */

/** What a person or an agent fills a starter with, by editing the file. */
function filled(harness: Harness): string {
  let text = starterBlueprint(harness, version);
  const set = (path: (string | number)[], value: unknown): void => {
    text = applyEdits(
      text,
      modify(text, path, value, {
        formattingOptions: { insertSpaces: true, tabSize: 2 }
      })
    );
  };
  set(["name"], "support");
  set(["card", "displayName"], "Support Agent");
  set(["card", "description"], "Answers product questions from the handbook.");
  set(["card", "skills", 0, "id"], "answer-questions");
  set(["card", "skills", 0, "name"], "Answer questions");
  set(["card", "skills", 0, "description"], "Answer from the handbook.");
  set(["definition", "soul"], "You answer product questions.");
  return text;
}

/** A comment's words, however it was wrapped. */
const commentText = (text: string): string =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.startsWith("//"))
    .map((line) => line.replace(/^\/\/\s*/, ""))
    .join(" ")
    .replace(/\s+/g, " ");

describe.each(HARNESSES)("the %s starter", (harness) => {
  const starter = starterBlueprint(harness, version);

  it("names the schema it is checked against, at this version", () => {
    const [major, minor] = version.split(".");
    expect(starter).toContain(
      `"$schema": "${schemaUrl(version, "agent", harness)}"`
    );
    expect(schemaUrl(version, "agent", harness)).toBe(
      `https://unpkg.com/create-dynamicagents@${major}.${minor}/schemas/agent.${harness}.schema.json`
    );
  });

  it("is refused, naming each placeholder, until it is filled in", () => {
    const read = readBlueprint(starter, harness);
    expect(read.ok).toBe(false);
    if (read.ok) return;
    expect(read.problems.map((problem) => problem.path)).toEqual([
      "name",
      "card.displayName",
      "card.description",
      "card.skills[0].id",
      "card.skills[0].name",
      "card.skills[0].description",
      "definition.soul"
    ]);
    for (const problem of read.problems) {
      expect(problem.message).toContain("placeholder");
    }
    // Every placeholder the file holds as a value is one of those problems.
    expect(starter.split(`: "${PLACEHOLDER}`).length - 1).toBe(
      read.problems.length
    );
  });

  it("is accepted once its placeholders are filled, comments and all", () => {
    const read = readBlueprint(filled(harness), harness);
    expect(read.ok ? [] : read.problems).toEqual([]);
  });

  it("says above each field what the schema says of it", () => {
    // The comments are the schema's descriptions, so a person or an agent
    // reading only the file learns what an editor would show them.
    const comments = commentText(starter);
    const missing: string[] = [];
    const walk = (schema: Record<string, unknown>, at: string): void => {
      const properties = schema.properties as
        Record<string, Record<string, unknown>> | undefined;
      for (const [key, property] of Object.entries(properties ?? {})) {
        const description = (property.description as string).replace(
          /\s+/g,
          " "
        );
        if (!comments.includes(description)) missing.push(`${at}${key}`);
        walk(property, `${at}${key}.`);
        const items = property.items as Record<string, unknown> | undefined;
        if (items !== undefined) walk(items, `${at}${key}[].`);
      }
    };
    walk(jsonSchemaOf(harness), "");
    expect(missing).toEqual([]);
  });

  it("writes no field that is there only to override a default", () => {
    const read = readBlueprint(filled(harness), harness);
    expect(read.ok && "compaction" in read.blueprint).toBe(false);
    if (harness === "think") {
      expect(commentText(starter)).toContain(
        "compaction (optional): When an A2A context's history compacts."
      );
    }
  });

  it("tells whoever fills it in how to create from it", () => {
    expect(starter).toContain(
      `npm create dynamicagents@latest agent ${harness} -- --blueprint ${starterFile("agent", harness)}`
    );
    expect(starter).toContain("--dry-run");
  });
});
