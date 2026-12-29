import { isCli, type AgentSpec } from "@/agent/spec";
import { render } from "@/shared/templates/render";
import { objectProp, quoted } from "@/shared/templates/text";
import cardSource from "./card.spec.ts.tpl";
import daemonClaudeSource from "./daemon.claude-code.spec.ts.tpl";
import daemonCodexSource from "./daemon.codex.spec.ts.tpl";
import pluginsSource from "./plugins.spec.ts.tpl";
import wiringCliSource from "./wiring.cli.spec.ts.tpl";
import wiringThinkSource from "./wiring.think.spec.ts.tpl";
import { CLI_KINDS } from "@/agent/templates/cli/kinds";
import type { AgentNames } from "@/agent/spec";

/**
 * The specs over the agent's wiring and its own data: no model and no network,
 * and each one guards a rule the next person editing that file would otherwise
 * have to remember. Every `import … from "@/agents/<tenant>/…"` in them names
 * a single specifier, and `namedFrom` never breaks one however long the path,
 * so they are written out in the templates.
 */

/** `test/card.spec.ts` */
export const cardSpec = (spec: AgentSpec): string =>
  render(cardSource, {
    when: { think: !isCli(spec.harness) },
    tokens: { TENANT: spec.tenant }
  });

/** `test/plugins.spec.ts`, on `think` */
export const pluginsSpec = (spec: AgentSpec): string =>
  render(pluginsSource, { tokens: { TENANT: spec.tenant } });

/** `test/wiring.spec.ts` */
export function wiringSpec(spec: AgentSpec, n: AgentNames): string {
  if (!isCli(spec.harness)) {
    return render(wiringThinkSource, {
      tokens: {
        TENANT: spec.tenant,
        HOST_CLASS: n.hostClass,
        AGENT_CLASS: n.agentClass
      }
    });
  }
  const kind = CLI_KINDS[spec.harness];
  return render(wiringCliSource, {
    when: { github: spec.capabilities.includes("github") },
    tokens: {
      TENANT: spec.tenant,
      HOST_CLASS: n.hostClass,
      AGENT_CLASS: n.agentClass,
      SESSION_BINDING: n.sessionBinding,
      HARNESS: kind.harness,
      PLACEHOLDER_HOST: kind.placeholderHost,
      // First, with its comma: a block cannot follow a property that needs
      // one (`src/shared/templates/render.ts`), and a long tenant id breaks it.
      BACKUPS: `${objectProp(
        "backups",
        [
          ["binding", '"SANDBOX_BACKUPS"'],
          ["prefix", quoted(`${spec.tenant}/`)]
        ],
        6
      )},`
    }
  });
}

/** `test/daemon.spec.ts`, on a CLI */
export const daemonSpec = (spec: AgentSpec): string =>
  render(spec.harness === "codex" ? daemonCodexSource : daemonClaudeSource, {
    when: { effort: spec.model.effort !== undefined },
    tokens: { TENANT: spec.tenant }
  });
