/**
 * One run's project, from a blueprint to the files it writes, behind one shape
 * for every kind, so `src/cli.ts` asks, writes and installs without knowing
 * which it is. What differs between an agent and a gate is here, and what each
 * is made of is in `src/agent/` and `src/gate/`.
 */
import { readBlueprint as readAgent } from "@/agent/blueprint/read";
import { starterBlueprint as agentStarter } from "@/agent/blueprint/starter";
import { specOf as agentSpec } from "@/agent/blueprint/to-spec";
import { copiedFiles, projectFiles as agentFiles } from "@/agent/files";
import { isCli, type Harness } from "@/agent/spec";
import { readBlueprint as readGate } from "@/gate/blueprint/read";
import { starterBlueprint as gateStarter } from "@/gate/blueprint/starter";
import { specOf as gateSpec } from "@/gate/blueprint/to-spec";
import { projectFiles as gateFiles } from "@/gate/files";
import type { Adapter } from "@/gate/spec";
import type { BlueprintKind } from "@/shared/blueprint/kinds";
import { problemsAt, type Problem } from "@/shared/blueprint/read";
import type { ProjectFile } from "@/shared/project";
import * as say from "./messages";
import { fetchSkills, type Fetched } from "./skills";

/** Everything a run writes, and says of what it wrote. */
export interface Project {
  /** What it is called, to a person. */
  name: string;
  /** The directory it goes in, unless one was named. */
  dir: string;
  files: ProjectFile[];
  /** What to do next, with the project in `named`. */
  next: (named: string) => string;
  /** The run's last line. */
  outro: string;
}

/** The project, or everything wrong with the blueprint it was to come from. */
export type Created =
  { ok: true; project: Project } | { ok: false; problems: Problem[] };

/** Runs a fetch of `count` skills with whoever is waiting told so. */
export type Fetching = (
  count: number,
  fetch: () => Promise<Fetched>
) => Promise<Fetched>;

/** What a kind does, once it is known what it runs on. */
export interface Build {
  /** The starter blueprint, as the text of its file. */
  starter: (version: string) => string;
  /** The project a blueprint file's text describes. `folder` is the file's own. */
  create: (
    source: string,
    folder: string,
    fetching: Fetching
  ) => Promise<Created>;
}

const agentOn = (harness: Harness): Build => ({
  starter: (version) => agentStarter(harness, version),
  create: async (source, folder, fetching) => {
    const read = readAgent(source, harness);
    if (!read.ok) return read;
    const { definition } = read.blueprint;
    const { skills } = definition;
    const fetched: Fetched =
      skills.length === 0
        ? { ok: true, skills: [] }
        : await fetching(skills.length, () =>
            fetchSkills(skills, folder, definition)
          );
    // Said where it is in the file, like any other problem it has.
    if (!fetched.ok) {
      return { ok: false, problems: problemsAt(source, fetched.problems) };
    }
    const spec = agentSpec(read.blueprint, fetched);
    return {
      ok: true,
      project: {
        name: spec.name,
        dir: spec.tenant,
        files: [...agentFiles(spec), ...copiedFiles(spec)],
        next: (named) => say.agentNextSteps(named, spec.tenant, isCli(harness)),
        outro: say.agentOutro(spec.name)
      }
    };
  }
});

const gateOn = (adapter: Adapter): Build => ({
  starter: (version) => gateStarter(adapter, version),
  create: async (source) => {
    const read = readGate(source, adapter);
    if (!read.ok) return read;
    const spec = gateSpec(read.blueprint);
    const { appName } = spec.slack;
    return {
      ok: true,
      project: {
        name: appName,
        dir: spec.name,
        files: gateFiles(spec),
        next: say.gateNextSteps,
        outro: say.gateOutro(appName)
      }
    };
  }
});

/**
 * Each kind's, by what it runs on: the value of one of its offers (`./kinds.ts`),
 * which are typed as the kind's own.
 */
const BUILDS: Record<BlueprintKind, (on: string) => Build> = {
  agent: (on) => agentOn(on as Harness),
  gate: (on) => gateOn(on as Adapter)
};

export const buildOf = (kind: BlueprintKind, on: string): Build =>
  BUILDS[kind](on);
