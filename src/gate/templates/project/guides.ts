import { hostOf, onWorkersDev } from "@/gate/address";
import type { GateSpec } from "@/gate/spec";
import { registrationMessage } from "@/shared/templates/registration";
import { render } from "@/shared/templates/render";
import { markdownText, mdTable } from "@/shared/templates/text";
import agentsSource from "./AGENTS.md.tpl";
import readmeSource from "./README.md.tpl";

/** What makes avatars when the blueprint names no `avatarModel`. */
const DEFAULT_AVATAR_MODEL = "openai/gpt-image-2.6-flare";

/** The models a gate pays for, as a sentence names them, each once. */
function modelsOf({ builtins: { admin, onboarding } }: GateSpec): string {
  const chat = [...new Set([admin.model.id, onboarding.model.id])]
    .map((id) => `\`${id}\``)
    .join(" and ");
  return `${chat} for its agents, and \`${admin.avatarModel?.id ?? DEFAULT_AVATAR_MODEL}\` for avatars`;
}

/** `README.md`: from the Slack app to the first message, and what comes after. */
export function readmeMd(spec: GateSpec): string {
  const { address, slack } = spec;
  const workersDev = onWorkersDev(address);
  return render(readmeSource, {
    tokens: {
      APP_NAME: markdownText(slack.appName),
      ADDRESS: address,
      TEAM_ID: slack.teamId,
      // Phrases rather than regions, which prettier would reformat in markdown.
      DEPLOY_NOTE: workersDev
        ? [
            `The address it prints has to be \`${address}\`.`,
            "If it isn't, your account has another name on `workers.dev`: correct the address in",
            "`wrangler.jsonc`, in `slack-app-manifest.json` and in the Slack app's settings, run",
            "`npm run types`, and deploy again."
          ].join("\n")
        : [
            `\`${hostOf(address)}\` has to be on a domain of the same Cloudflare account.`,
            "The first deploy creates its DNS record and its certificate, which can take a few",
            "minutes."
          ].join("\n"),
      REGISTRATION_MESSAGE: registrationMessage({
        name: "my-agent",
        tenant: "<its-tenant-id>",
        host: "my-agent.<your-account>.workers.dev"
      }),
      MOVE_TITLE: workersDev ? "your own domain" : "another domain",
      MOVE_ROUTE: workersDev
        ? "put these two in place of `workers_dev`"
        : "the pattern in `routes` to its host",
      MODELS: modelsOf(spec),
      FILES_TABLE: mdTable(
        ["file", "what it decides"],
        [
          [
            "[`src/config.ts`](src/config.ts)",
            "Its two agents' models, what is added to their souls, and how long tasks and questions wait."
          ],
          [
            "[`wrangler.jsonc`](wrangler.jsonc)",
            "Its address, its workspace and its admin channel."
          ],
          [
            "[`slack-app-manifest.json`](slack-app-manifest.json)",
            "The Slack app: its name, its permissions, its events and its two URLs."
          ]
        ]
      )
    }
  });
}

/** `AGENTS.md`: how to work in a generated gate. */
export const agentsMd = ({ name }: GateSpec): string =>
  render(agentsSource, {
    tokens: {
      NAME: name,
      WHERE_TABLE: mdTable(
        ["You are changing…", "It goes in"],
        [
          [
            "a built-in agent's model, or what is added to its soul",
            "`BUILTINS` in `src/config.ts`"
          ],
          [
            "how long a task or a question waits, and what one session covers",
            "`GATE_POLICY` in `src/config.ts`"
          ],
          [
            "the address, the workspace, the admin channel",
            "`vars` in `wrangler.jsonc`"
          ],
          [
            "the Slack app's name, permissions or events",
            "`slack-app-manifest.json`, and the app's settings"
          ],
          [
            "which agents there are, and where",
            "nothing here: tell Agents Admin, in Slack"
          ],
          [
            "how the gate routes, waits, stops or asks",
            "**`@dynamicagents/gates-core`**, not here"
          ],
          [
            "how a message or a form looks in Slack",
            "**`@dynamicagents/gates-adapters`**, not here"
          ],
          [
            "what Agents Admin or onboarding can do",
            "**`@dynamicagents/gates-builtins`**, not here"
          ]
        ]
      )
    }
  });
