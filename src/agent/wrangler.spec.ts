import { describe, expect, it } from "vitest";
import { parse, type ParseError } from "jsonc-parser";
import { projectFiles } from "./files";
import { variants } from "./fixtures";
import { names } from "./names";
import { isCli, type AgentSpec } from "./spec";
import { CLI_KINDS } from "./templates/cli/kinds";
import { CLI_VERSIONS, COMPATIBILITY_DATE } from "@/train";

/**
 * `wrangler.jsonc`, parsed and read for what it says: the one generated file
 * whose values are read by a deploy rather than by a compiler, so a wrong one
 * fails at deploy or at the first request rather than in a check.
 *
 * Parsed with `jsonc-parser`, comments and all, the parser the CLI reads a
 * blueprint with.
 */

interface Wrangler {
  name: string;
  main: string;
  compatibility_date: string;
  compatibility_flags: string[];
  build?: { command: string };
  limits?: { cpu_ms: number };
  workers_dev: boolean;
  preview_urls: boolean;
  ai: { binding: string; remote?: boolean };
  browser?: { binding: string; remote?: boolean };
  worker_loaders?: { binding: string }[];
  containers?: {
    class_name: string;
    scheduling_policy?: string;
    observability?: unknown;
    images: { app: { dockerfile: string; build_vars: Record<string, string> } };
  }[];
  r2_buckets?: { binding: string; bucket_name: string }[];
  durable_objects: { bindings: { class_name: string; name: string }[] };
  artifacts: { binding: string; namespace: string }[];
  migrations: { tag: string; new_sqlite_classes: string[] }[];
  workflows: { name: string; binding: string; class_name: string }[];
  secrets: { required: string[] };
}

const config = (spec: AgentSpec): Wrangler => {
  const file = projectFiles(spec).find(
    (entry) => entry.path === "wrangler.jsonc"
  );
  const errors: ParseError[] = [];
  const value = parse(file!.contents, errors) as Wrangler;
  if (errors.length > 0) throw new Error("wrangler.jsonc does not parse");
  return value;
};

describe.each(variants())("$label", ({ spec }) => {
  const wrangler = config(spec);
  const n = names(spec.tenant);
  const cli = isCli(spec.harness);

  it("is named for the tenant, and points at the Worker entry", () => {
    expect(wrangler.name).toBe(spec.tenant);
    expect(wrangler.main).toBe("src/index.ts");
  });

  it("declares the compatibility date this CLI pins, and one flag", () => {
    // Against `src/train.ts` itself, not against the fixture that generated
    // the file. `nodejs_compat` is the date's business: workerd turns it on by
    // default from 2026-08-04, which every date this CLI pins is past. The one
    // flag is every project's, and `src/projects.spec.ts` says why.
    expect(wrangler.compatibility_date).toBe(COMPATIBILITY_DATE);
    expect(wrangler.compatibility_flags).toEqual([
      "global_fetch_strictly_public"
    ]);
  });

  it("serves one origin to start on", () => {
    expect(wrangler.workers_dev).toBe(true);
    expect(wrangler.preview_urls).toBe(false);
  });

  it("binds what core requires, and the session only where it has a container", () => {
    expect(wrangler.ai.binding).toBe("AI");
    expect(
      wrangler.durable_objects.bindings.map((binding) => binding.name)
    ).toEqual([n.hostClass, n.agentClass, ...(cli ? [n.sessionBinding] : [])]);
    expect(wrangler.artifacts).toEqual([
      { binding: "ARTIFACTS", namespace: spec.tenant }
    ]);
  });

  it("creates its Durable Objects in one first tag", () => {
    expect(wrangler.migrations).toEqual([
      {
        tag: "v1",
        new_sqlite_classes: [
          n.hostClass,
          n.agentClass,
          ...(cli ? [n.sessionClass] : [])
        ]
      }
    ]);
  });

  it("binds core's one workflow under this Worker's name", () => {
    expect(wrangler.workflows).toEqual([
      {
        name: `${spec.tenant}-one-step-workflow`,
        binding: "ONE_STEP_WORKFLOW",
        class_name: "OneStepWorkflow"
      }
    ]);
  });

  it("asks for core's secrets, and a capability's", () => {
    expect(wrangler.secrets.required).toEqual([
      "A2A_SIGNING_KEY",
      "GATE_ORIGINS",
      ...(spec.capabilities.includes("github")
        ? ["GITHUB_TOKEN", "GITHUB_NAME", "GITHUB_EMAIL"]
        : [])
    ]);
  });

  it("binds the browser and its loader together, or neither", () => {
    const browser = spec.capabilities.includes("browser");
    expect(wrangler.browser !== undefined).toBe(browser);
    expect(wrangler.worker_loaders !== undefined).toBe(browser);
    if (browser) expect(wrangler.browser?.remote).toBe(true);
  });

  it("reaches its models through the account, even in development", () => {
    // The `AI` binding has no local mode, so `wrangler dev` without `remote`
    // would answer every turn with an error.
    expect(wrangler.ai).toEqual({ binding: "AI", remote: true });
  });

  it("gives a CLI agent its container, its build and its bucket", () => {
    if (!isCli(spec.harness)) {
      expect(wrangler.containers).toBeUndefined();
      expect(wrangler.build).toBeUndefined();
      expect(wrangler.r2_buckets).toBeUndefined();
      return;
    }
    const kind = CLI_KINDS[spec.harness];
    expect(wrangler.build).toEqual({
      command: "node scripts/build-daemon.mjs"
    });
    expect(wrangler.limits).toEqual({ cpu_ms: 300000 });
    expect(wrangler.containers).toHaveLength(1);
    const container = wrangler.containers![0]!;
    expect(container.class_name).toBe(n.sessionClass);
    // A container per session object, and the daemon's output kept: what a
    // session's failure is read from afterwards.
    expect(container.scheduling_policy).toBe("durable_object");
    expect(container.observability).toEqual({ logs: { enabled: true } });
    expect(container.images.app.dockerfile).toBe("./Dockerfile");
    expect(container.images.app.build_vars).toMatchObject({
      DAEMON: spec.tenant,
      [kind.versionVar]: CLI_VERSIONS[spec.harness]
    });
    expect("GH_VERSION" in container.images.app.build_vars).toBe(
      spec.capabilities.includes("github")
    );
    expect(wrangler.r2_buckets).toEqual([
      { binding: "SANDBOX_BACKUPS", bucket_name: n.bucketName }
    ]);
  });
});
