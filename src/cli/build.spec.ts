import { describe, expect, it } from "vitest";
import { MAXIMAL_SKILLS, blueprintFor } from "@/agent/fixtures";
import { blueprintFor as gateBlueprint } from "@/gate/fixtures";
import { withValue } from "@/shared/testing/blueprint";
import { buildOf, type Project } from "./build";
import { READY } from "./kinds";

/**
 * The one shape `src/cli.ts` runs every kind through. What each kind writes is
 * its own specs' business; here is that every answer to the two questions leads
 * to something that can be built.
 */

const projectFrom = async (
  build: ReturnType<typeof buildOf>,
  blueprint: Record<string, unknown>
): Promise<Project> => {
  const read = build.read(JSON.stringify(blueprint));
  if (!read.ok) throw new Error(JSON.stringify(read.problems));
  expect(read.draft.skills).toBe(0);
  const finished = await read.draft.finish("/nowhere");
  if (!finished.ok) throw new Error(JSON.stringify(finished.problems));
  return finished.project;
};

const pathsOf = (project: Project) => project.files.map((file) => file.path);

describe("buildOf", () => {
  it.each(
    READY.flatMap(({ value, offers }) =>
      offers.map((offer) => [value, offer.value] as const)
    )
  )(
    "starts a %s on %s with a blueprint it reads, down to its placeholders",
    (kind, on) => {
      const build = buildOf(kind, on);
      const read = build.read(build.starter("1.2.3"));
      if (read.ok) throw new Error("expected a starter to be refused");
      expect(read.problems.length).toBeGreaterThan(0);
      for (const problem of read.problems) {
        expect(problem.message, problem.path).toContain("placeholder");
      }
    }
  );

  it("creates an agent, named by its card and put in its tenant's folder", async () => {
    const project = await projectFrom(
      buildOf("agent", "codex"),
      blueprintFor("codex", "support", false)
    );
    expect(project).toMatchObject({ name: "Support Agent", dir: "support" });
    expect(pathsOf(project)).toContain("Dockerfile");
    // A CLI's container is what makes a deploy need Docker.
    expect(project.next("support")).toContain("Docker");
    expect(project.outro).toContain("Support Agent");
  });

  it("creates a gate, named by its Slack app and put in the gate's folder", async () => {
    const project = await projectFrom(
      buildOf("gate", "slack"),
      gateBlueprint("slack")
    );
    expect(project).toMatchObject({ name: "Acme Agents", dir: "acme-gate" });
    expect(pathsOf(project)).toContain("slack-app-manifest.json");
    expect(project.next("acme-gate")).toContain("cd acme-gate");
    expect(project.outro).toContain("Acme Agents");
  });

  it("says how many skills an agent has to fetch, before it does", () => {
    const skills = MAXIMAL_SKILLS.skills.map(({ name }) => ({
      source: `./skills/${name}`
    }));
    const read = buildOf("agent", "think").read(
      JSON.stringify(
        withValue(
          blueprintFor("think", "support", false),
          ["definition", "skills"],
          skills
        )
      )
    );
    expect(read.ok && read.draft.skills).toBe(skills.length);
  });
});
