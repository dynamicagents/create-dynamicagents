import { describe, expect, it } from "vitest";
import { contentsAt as at, jsonAt } from "@/shared/testing/project";
import { COMPATIBILITY_DATE, GATES, RUNTIME, TRAIN } from "@/train";
import { hostOf, onWorkersDev } from "./address";
import { projectFiles } from "./files";
import { specs, variants } from "./fixtures";

/**
 * What a generated gate consists of, and the wiring that has to agree with
 * itself across files, as `src/agent/files.spec.ts` holds an agent's. What every
 * project holds, whatever its kind, is `src/projects.spec.ts`'s.
 */

interface Bound {
  class_name: string;
}

interface Wrangler {
  name: string;
  main: string;
  compatibility_date: string;
  workers_dev: boolean;
  routes?: { pattern: string; custom_domain: boolean }[];
  vars: Record<string, string>;
  secrets: { required: string[] };
  ai: { binding: string; remote: boolean };
  artifacts: { binding: string; namespace: string }[];
  durable_objects: { bindings: (Bound & { name: string })[] };
  migrations: { tag: string; new_sqlite_classes: string[] }[];
  triggers: { crons: string[] };
  workflows: (Bound & { name: string; binding: string })[];
}

interface SlackApp {
  display_information: { name: string; description: string };
  features: { bot_user: { display_name: string } };
  oauth_config: { scopes: { bot: string[] } };
  settings: {
    event_subscriptions: { request_url: string; bot_events: string[] };
    interactivity: { is_enabled: boolean; request_url: string };
  };
}

describe.each(variants())("$label", ({ spec }) => {
  const files = projectFiles(spec);
  const wrangler = jsonAt<Wrangler>(files, "wrangler.jsonc");
  const index = at(files, "src/index.ts");

  it("writes a complete project, and exactly this one", () => {
    // Exhaustive, for the reason an agent's list is: a sample is silent about a
    // file that stops being written.
    expect(files.map((file) => file.path)).toEqual([
      "package.json",
      "wrangler.jsonc",
      "slack-app-manifest.json",
      "tsconfig.json",
      "vitest.config.ts",
      "eslint.config.js",
      ".prettierrc",
      ".prettierignore",
      ".gitignore",
      ".gitattributes",
      ".nvmrc",
      ".env.example",
      "README.md",
      "AGENTS.md",
      "src/index.ts",
      "src/config.ts",
      "test/tsconfig.json",
      "test/setup.ts",
      "test/gate.spec.ts"
    ]);
  });

  it("is named for the gate, and points at the Worker entry", () => {
    expect(wrangler.name).toBe(spec.name);
    expect(wrangler.main).toBe("src/index.ts");
    expect(wrangler.compatibility_date).toBe(COMPATIBILITY_DATE);
    expect(jsonAt<{ name: string }>(files, "package.json").name).toBe(
      spec.name
    );
  });

  it("answers on its one address, and on nothing else", () => {
    expect(wrangler.vars.PUBLIC_ORIGIN).toBe(spec.address);
    if (onWorkersDev(spec.address)) {
      expect(wrangler.workers_dev).toBe(true);
      expect(wrangler.routes).toBeUndefined();
      return;
    }
    expect(wrangler.workers_dev).toBe(false);
    expect(wrangler.routes).toEqual([
      { pattern: hostOf(spec.address), custom_domain: true }
    ]);
  });

  it("serves the blueprint's workspace, from its admin channel", () => {
    expect(wrangler.vars.SLACK_TEAM_ID).toBe(spec.slack.teamId);
    expect(wrangler.vars.ADMIN_CHANNEL_ID).toBe(spec.slack.adminChannelId);
  });

  it("exports every class its config binds, and creates each object once", () => {
    // Cloudflare finds a class by its name among the entry's exports, and says
    // it is missing only at deploy.
    const objects = wrangler.durable_objects.bindings.map(
      (binding) => binding.class_name
    );
    const workflows = wrangler.workflows.map((entry) => entry.class_name);
    for (const className of [...objects, ...workflows]) {
      expect(index, className).toMatch(
        new RegExp(String.raw`export \{[^}]*\b${className}\b[^}]*\}`)
      );
    }
    expect(wrangler.migrations).toEqual([
      { tag: "v1", new_sqlite_classes: objects }
    ]);
    // A session lives inside its identity: exported, never bound.
    for (const session of ["AdminSession", "OnboardingSession"]) {
      expect(index).toContain(session);
      expect(objects).not.toContain(session);
      expect(at(files, "vitest.config.ts")).toContain(
        `${session}: "DurableObject"`
      );
    }
  });

  it("runs the four workflows, and the hourly one on a cron", () => {
    expect(wrangler.workflows).toEqual(
      [
        ["message", "MESSAGE_WORKFLOW", "MessageWorkflow"],
        ["cancel", "CANCEL_WORKFLOW", "CancelWorkflow"],
        ["sync-names", "SYNC_NAMES_WORKFLOW", "SyncNamesWorkflow"],
        ["one-step", "ONE_STEP_WORKFLOW", "OneStepWorkflow"]
      ].map(([name, binding, className]) => ({
        name: `${spec.name}-${name}-workflow`,
        binding,
        class_name: className
      }))
    );
    expect(wrangler.triggers.crons).toEqual(["0 * * * *"]);
  });

  it("binds what its own agents need", () => {
    expect(wrangler.ai).toEqual({ binding: "AI", remote: true });
    expect(wrangler.artifacts).toEqual([
      { binding: "ARTIFACTS", namespace: spec.name }
    ]);
  });

  it("asks for the secrets its example names, with a default for its tests", () => {
    const example = at(files, ".env.example");
    for (const secret of wrangler.secrets.required) {
      expect(example, secret).toMatch(new RegExp(`^${secret}=$`, "m"));
      expect(at(files, "vitest.config.ts"), secret).toContain(
        `process.env.${secret} ??=`
      );
    }
    expect(example.match(/^[A-Z0-9_]+=$/gm)).toHaveLength(
      wrangler.secrets.required.length
    );
  });

  it("prints a key for each secret that is one", () => {
    const { scripts } = jsonAt<{ scripts: Record<string, string> }>(
      files,
      "package.json"
    );
    expect(scripts.keygen!.match(/--secret \w+/g)).toEqual([
      "--secret GATE_JWT_PRIVATE_KEY",
      "--secret A2A_SIGNING_KEY"
    ]);
  });

  it("depends on the gates packages, and on what they leave to the Worker", () => {
    const { dependencies } = jsonAt<{ dependencies: Record<string, string> }>(
      files,
      "package.json"
    );
    expect(dependencies).toEqual({
      "@ai-sdk/openai": RUNTIME["@ai-sdk/openai"],
      "@cloudflare/computer": RUNTIME["@cloudflare/computer"],
      "@cloudflare/think": RUNTIME["@cloudflare/think"],
      "@dynamicagents/agents-core": TRAIN.core,
      "@dynamicagents/agents-harnesses": TRAIN.harnesses,
      "@dynamicagents/gates-adapters": GATES.adapters,
      "@dynamicagents/gates-builtins": GATES.builtins,
      "@dynamicagents/gates-core": GATES.core,
      agents: RUNTIME.agents,
      ai: RUNTIME.ai,
      "just-bash": RUNTIME["just-bash"],
      zod: RUNTIME.zod
    });
  });

  it("holds nothing of an agent's project in its tooling", () => {
    for (const path of [
      "eslint.config.js",
      ".gitignore",
      ".gitattributes",
      ".prettierignore"
    ]) {
      expect(at(files, path), path).not.toMatch(/src\/agents|container/);
    }
  });

  describe("its Slack app", () => {
    const app = jsonAt<SlackApp>(files, "slack-app-manifest.json");

    it("is named as the blueprint says, within Slack's limits", () => {
      expect(app.display_information.name).toBe(spec.slack.appName);
      expect(app.features.bot_user.display_name).toBe(spec.slack.appName);
      expect(app.display_information.description.length).toBeLessThanOrEqual(
        140
      );
    });

    it("sends everything to this gate", () => {
      expect(app.settings.event_subscriptions.request_url).toBe(
        `${spec.address}/slack/events`
      );
      expect(app.settings.interactivity).toEqual({
        is_enabled: true,
        request_url: `${spec.address}/slack/interactivity`
      });
    });

    it("has the events the adapter reads, and what each one takes", () => {
      // gates-adapters' README has the list. A scope left out is an event Slack
      // never sends, or a call it refuses, and nothing here would say so.
      expect(app.settings.event_subscriptions.bot_events).toEqual([
        "app_mention",
        "message.channels",
        "message.groups",
        "message.im",
        "reaction_added",
        "team_join"
      ]);
      expect(app.oauth_config.scopes.bot).toEqual([
        "app_mentions:read",
        "channels:history",
        "channels:read",
        "chat:write",
        "chat:write.customize",
        "groups:history",
        "groups:read",
        "im:history",
        "reactions:read",
        "reactions:write",
        "users:read"
      ]);
    });
  });
});

describe("src/config.ts", () => {
  it("holds what the blueprint says of each of its agents", () => {
    const config = at(projectFiles(specs.maximalSlack), "src/config.ts");
    // Each soul as a template literal, so its prose reads as written.
    expect(config).toContain("addToSoul: `Every agent's name starts");
    expect(config).toContain("addToSoul: `To reach the people");
    expect(config).toContain('id: "google/nano-banana-3"');
    expect(config).toContain('aspect_ratio: "1:1"');
    expect(config).toContain("prompt_upsampling: true");
    expect(config).toContain("seed: 42");
  });

  it("leaves out what the blueprint does", () => {
    const config = at(projectFiles(specs.slack), "src/config.ts");
    expect(config).not.toMatch(/^\s*(addToSoul|avatarModel):/m);
  });
});

describe("the guides", () => {
  const starter = at(projectFiles(specs.slack), "README.md");
  const maximal = at(projectFiles(specs.maximalSlack), "README.md");

  it("name this gate's address wherever a reader copies it from", () => {
    expect(starter).toContain(`GATE_ORIGINS=["${specs.slack.address}"]`);
    expect(maximal).toContain(`GATE_ORIGINS=["${specs.maximalSlack.address}"]`);
  });

  it("give a local gate every value that is the deployed one's own", () => {
    const local = starter.split("## Running it locally")[1]!;
    const { vars } = jsonAt<Wrangler>(
      projectFiles(specs.slack),
      "wrangler.jsonc"
    );
    for (const name of [
      ...Object.keys(vars),
      "SLACK_BOT_TOKEN",
      "SLACK_SIGNING_SECRET"
    ]) {
      expect(local).toMatch(new RegExp(`^ +${name}=`, "m"));
    }
  });

  it("move a gate from the address it has", () => {
    expect(starter).toContain("## Moving to your own domain");
    expect(maximal).toContain("## Moving to another domain");
  });

  it("name every model somebody has to pay for, each once", () => {
    expect(starter).toContain(
      "This gate uses `openai/luna` for its agents, and `openai/gpt-image-2.6-flare` for avatars."
    );
    expect(maximal).toContain(
      "This gate uses `anthropic/claude-opus-5.5` and `openai/luna` for its agents, and `google/nano-banana-3` for avatars."
    );
  });
});
