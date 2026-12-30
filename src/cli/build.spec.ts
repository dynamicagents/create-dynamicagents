import { describe, expect, it } from "vitest";
import { blueprintFor } from "@/agent/fixtures";
import { blueprintFor as gateBlueprint } from "@/gate/fixtures";
import { withValue } from "@/shared/testing/blueprint";
import { buildOf, type Fetching, type Project } from "./build";
import { READY } from "./kinds";

/**
 * The one shape `src/cli.ts` runs every kind through. What each kind writes is
 * its own specs' business; here is that every answer to the two questions leads
 * to something that can be built.
 */

const NOWHERE = "/nowhere";
/** What a blueprint that names no skill never gets to. */
const noFetch: Fetching = () => Promise.reject(new Error("nothing to fetch"));

const projectFrom = async (
  build: ReturnType<typeof buildOf>,
  blueprint: Record<string, unknown>
): Promise<Project> => {
  const made = await build.create(JSON.stringify(blueprint), NOWHERE, noFetch);
  if (!made.ok) throw new Error(JSON.stringify(made.problems));
  return made.project;
};

const pathsOf = (project: Project) => project.files.map((file) => file.path);

describe("buildOf", () => {
  it.each(
    READY.flatMap(({ value, offers }) =>
      offers.map((offer) => [value, offer.value] as const)
    )
  )(
    "starts a %s on %s with a blueprint it reads, down to its placeholders",
    async (kind, on) => {
      const build = buildOf(kind, on);
      const made = await build.create(build.starter("1.2.3"), NOWHERE, noFetch);
      if (made.ok) throw new Error("expected a starter to be refused");
      expect(made.problems.length).toBeGreaterThan(0);
      for (const problem of made.problems) {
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

  it("says how many skills it is fetching, and places one that fails", async () => {
    const skills = [{ source: "./skills/a" }, { source: "./skills/b" }];
    let count = 0;
    const made = await buildOf("agent", "think").create(
      JSON.stringify(
        withValue(
          blueprintFor("think", "support", false),
          ["definition", "skills"],
          skills
        )
      ),
      NOWHERE,
      async (asked) => {
        count = asked;
        return {
          ok: false,
          problems: [{ path: ["definition", "skills", 1], message: "No." }]
        };
      }
    );
    expect(count).toBe(skills.length);
    expect(made.ok ? [] : made.problems).toMatchObject([
      { path: "definition.skills[1]", message: "No." }
    ]);
  });
});
