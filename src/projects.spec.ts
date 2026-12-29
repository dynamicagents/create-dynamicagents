import { describe, expect, it } from "vitest";
import { projectFiles as agentFiles } from "@/agent/files";
import { variants as agents } from "@/agent/fixtures";
import { TENANT_MAX } from "@/agent/names";
import { projectFiles as gateFiles } from "@/gate/files";
import { variants as gates } from "@/gate/fixtures";
import { GATE_NAME_MAX } from "@/gate/names";
import { contentsAt, jsonAt } from "@/shared/testing/project";

/**
 * What every project this CLI writes has to hold, whatever its kind.
 *
 * Some of it is what an agent and a gate need of each other, where one of them
 * missing it is a call that fails on Cloudflare and nowhere else. The rest is
 * what a project's own `npm run check` would not say. What only one kind holds
 * is in the specs of `src/agent/` and `src/gate/`.
 */

interface Wrangler {
  name: string;
  compatibility_flags: string[];
  preview_urls: boolean;
  workflows: { name: string }[];
}

interface Manifest {
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const PROJECTS = [
  ...agents().map(({ label, spec }) => ({
    label: `agent ${label}`,
    files: agentFiles(spec)
  })),
  ...gates().map(({ label, spec }) => ({
    label: `gate ${label}`,
    files: gateFiles(spec)
  }))
];

describe.each(PROJECTS)("$label", ({ files }) => {
  const wrangler = jsonAt<Wrangler>(files, "wrangler.jsonc");

  it("can reach a Worker of its own account on workers.dev", () => {
    // Without the flag Cloudflare answers such a call with a 404 (error 1042),
    // so a gate and an agent there could not talk. It has no effect in local
    // workerd, so nothing but a deploy would show it missing.
    expect(wrangler.compatibility_flags).toEqual([
      "global_fetch_strictly_public"
    ]);
  });

  it("has no address but its own", () => {
    expect(wrangler.preview_urls).toBe(false);
  });

  it("names every Workflow for its Worker", () => {
    // Workflows share one list per account, and a deploy takes over a name
    // another Worker owns without a word.
    expect(wrangler.workflows.length).toBeGreaterThan(0);
    for (const { name } of wrangler.workflows) {
      expect(name.startsWith(`${wrangler.name}-`), name).toBe(true);
    }
  });

  it("holds no model credential, and names none to fill in", () => {
    // Every model is reached through the `AI` binding and AI Gateway.
    expect(contentsAt(files, "wrangler.jsonc")).toContain('"binding": "AI"');
    for (const file of files) {
      expect(file.contents, file.path).not.toMatch(
        /ANTHROPIC_API_KEY|OPENAI_API_KEY|CLAUDE_CODE_OAUTH_TOKEN/
      );
    }
  });

  it("writes one file per path, and nothing empty", () => {
    const paths = files.map((file) => file.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const file of files) expect(file.contents, file.path).not.toBe("");
  });

  it("ends every file with exactly one newline", () => {
    for (const file of files) {
      expect(file.contents.endsWith("\n"), file.path).toBe(true);
      expect(file.contents.endsWith("\n\n"), file.path).toBe(false);
    }
  });

  it("never writes two consecutive blank lines", () => {
    // The invariant `src/shared/templates/render.ts`'s regions depend on: the
    // blank line separating a region from its neighbour belongs *inside* it,
    // so dropping the region leaves exactly one. Prettier collapses a double
    // blank line, so each kind's `formatting.spec.ts` catches it for every
    // file it has a parser for; this is the one check over the files it skips,
    // `.gitignore`, `.env.example` and the `Dockerfile` among them.
    for (const file of files) {
      expect(file.contents, file.path).not.toContain("\n\n\n");
    }
  });

  it("keeps both dependency maps sorted, as npm would", () => {
    // npm rewrites an unsorted map on the first install, so an unsorted one
    // here is a diff in the user's first commit that they did not make.
    const manifest = jsonAt<Manifest>(files, "package.json");
    for (const key of ["dependencies", "devDependencies"] as const) {
      const keys = Object.keys(manifest[key]);
      expect(keys, key).toEqual([...keys].sort((a, b) => a.localeCompare(b)));
    }
  });

  it("says a paid Workers plan is needed, in both guides", () => {
    expect(contentsAt(files, "README.md")).toContain(
      "A paid Cloudflare Workers plan is required."
    );
    expect(contentsAt(files, "AGENTS.md")).toContain(
      "A paid Cloudflare Workers plan is a requirement"
    );
  });

  it("ships AGENTS.md and no CLAUDE.md", () => {
    const paths = files.map((file) => file.path);
    expect(paths).toContain("AGENTS.md");
    expect(paths).not.toContain("CLAUDE.md");
  });
});

it("fits the longest name's Workflows in the 64 characters Cloudflare takes", () => {
  const longest = (max: number) => "a".repeat(max);
  const named = [
    ...agents().map(({ spec }) =>
      agentFiles({ ...spec, tenant: longest(TENANT_MAX) })
    ),
    ...gates().map(({ spec }) =>
      gateFiles({ ...spec, name: longest(GATE_NAME_MAX) })
    )
  ].flatMap((files) => jsonAt<Wrangler>(files, "wrangler.jsonc").workflows);
  for (const { name } of named) {
    expect(name.length, name).toBeLessThanOrEqual(64);
  }
});
