import { describe, expect, it } from "vitest";
import { projectFiles as agentFiles } from "@/agent/files";
import { variants as agents } from "@/agent/fixtures";
import { TENANT_MAX } from "@/agent/names";
import { projectFiles as gateFiles } from "@/gate/files";
import { variants as gates } from "@/gate/fixtures";
import { GATE_NAME_MAX } from "@/gate/names";
import { contentsAt, jsonAt } from "@/shared/testing/project";
import { COMPATIBILITY_DATE } from "@/train";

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
  main: string;
  compatibility_date: string;
  ai: unknown;
  artifacts: unknown;
  secrets: { required: string[] };
  durable_objects: { bindings: { class_name: string }[] };
  migrations: unknown;
  workflows: { name: string; class_name: string }[];
}

interface Manifest {
  name: string;
  scripts: { check: string; types: string };
  dependencies: Record<string, string>;
  devDependencies: Record<string, string>;
}

const PROJECTS = [
  ...agents().map(({ label, spec }) => ({
    label: `agent ${label}`,
    name: spec.tenant,
    files: agentFiles(spec)
  })),
  ...gates().map(({ label, spec }) => ({
    label: `gate ${label}`,
    name: spec.name,
    files: gateFiles(spec)
  }))
];

describe.each(PROJECTS)("$label", ({ files, name }) => {
  const wrangler = jsonAt<Wrangler>(files, "wrangler.jsonc");
  const manifest = jsonAt<Manifest>(files, "package.json");

  it("has one name, and starts at its entry on the pinned date", () => {
    expect(wrangler).toMatchObject({
      name,
      main: "src/index.ts",
      compatibility_date: COMPATIBILITY_DATE
    });
    expect(manifest.name).toBe(name);
  });

  it("reaches its models and its documents through the account", () => {
    // The `AI` binding has no local mode, so without `remote` every turn under
    // `wrangler dev` would be an error.
    expect(wrangler.ai).toEqual({ binding: "AI", remote: true });
    expect(wrangler.artifacts).toEqual([
      { binding: "ARTIFACTS", namespace: name }
    ]);
  });

  it("exports every class it binds, and creates each object once", () => {
    // Cloudflare finds a class by its name among the entry's exports, and says
    // it is missing only at deploy.
    const objects = wrangler.durable_objects.bindings.map(
      (binding) => binding.class_name
    );
    const workflows = wrangler.workflows.map((entry) => entry.class_name);
    for (const className of [...objects, ...workflows]) {
      expect(contentsAt(files, "src/index.ts"), className).toMatch(
        new RegExp(String.raw`export \{[^}]*\b${className}\b[^}]*\}`)
      );
    }
    expect(wrangler.migrations).toEqual([
      { tag: "v1", new_sqlite_classes: objects }
    ]);
  });

  it("asks for the secrets its example names, with a default for its tests", () => {
    const example = contentsAt(files, ".env.example");
    for (const secret of wrangler.secrets.required) {
      expect(example, secret).toMatch(new RegExp(`^${secret}=$`, "m"));
      expect(contentsAt(files, "vitest.config.ts"), secret).toContain(
        `process.env.${secret} ??=`
      );
    }
    expect(example.match(/^[A-Z0-9_]+=$/gm)).toHaveLength(
      wrangler.secrets.required.length
    );
  });

  it("checks its types first, then its format, its lint and its specs", () => {
    const steps = manifest.scripts.check.split(" && ");
    expect(steps[0]).toBe("wrangler types --check");
    expect(steps).toEqual(
      expect.arrayContaining([
        "prettier --check .",
        "eslint .",
        "tsc",
        "tsc -p test/tsconfig.json"
      ])
    );
  });

  it("types a variable as text, so changing its value leaves the types alone", () => {
    expect(manifest.scripts.types).toBe("wrangler types --strict-vars=false");
  });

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
