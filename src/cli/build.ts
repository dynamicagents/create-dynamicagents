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
import { fetchSkills } from "./skills";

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

type Outcome<T> = ({ ok: true } & T) | { ok: false; problems: Problem[] };

/** A blueprint with nothing wrong in it, and what it still has to fetch. */
export interface Draft {
  /** How many skills it names, each fetched before anything is written. */
  skills: number;
  /** The project, once they are. `folder` is the blueprint's own. */
  finish: (folder: string) => Promise<Outcome<{ project: Project }>>;
}

/** What a kind does, once it is known what it runs on. */
export interface Build {
  /** The starter blueprint, as the text of its file. */
  starter: (version: string) => string;
  /** A blueprint file's text, read, or every problem it has. */
  read: (source: string) => Outcome<{ draft: Draft }>;
}

const agentOn = (harness: Harness): Build => ({
  starter: (version) => agentStarter(harness, version),
  read: (source) => {
    const read = readAgent(source, harness);
    if (!read.ok) return read;
    const { definition } = read.blueprint;
    return {
      ok: true,
      draft: {
        skills: definition.skills.length,
        finish: async (folder) => {
          const fetched =
            definition.skills.length === 0
              ? { ok: true as const, skills: [] }
              : await fetchSkills(definition.skills, folder, definition);
          // Said where it is in the file, like any other problem it has.
          if (!fetched.ok) {
            return {
              ok: false,
              problems: problemsAt(source, fetched.problems)
            };
          }
          const spec = agentSpec(read.blueprint, fetched);
          return {
            ok: true,
            project: {
              name: spec.name,
              dir: spec.tenant,
              files: [...agentFiles(spec), ...copiedFiles(spec)],
              next: (named) =>
                say.agentNextSteps(named, spec.tenant, isCli(harness)),
              outro: say.agentOutro(spec.name)
            }
          };
        }
      }
    };
  }
});

const gateOn = (adapter: Adapter): Build => ({
  starter: (version) => gateStarter(adapter, version),
  read: (source) => {
    const read = readGate(source, adapter);
    if (!read.ok) return read;
    const spec = gateSpec(read.blueprint);
    const { appName } = spec.slack;
    return {
      ok: true,
      draft: {
        skills: 0,
        finish: async () => ({
          ok: true,
          project: {
            name: appName,
            dir: spec.name,
            files: gateFiles(spec),
            next: say.gateNextSteps,
            outro: say.gateOutro(appName)
          }
        })
      }
    };
  }
});

/**
 * How a `kind` on `on` is built. `on` is the value of one of that kind's offers
 * (`./kinds.ts`), which are typed as the kind's own.
 */
export const buildOf = (kind: BlueprintKind, on: string): Build =>
  kind === "agent" ? agentOn(on as Harness) : gateOn(on as Adapter);
