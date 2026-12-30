import { hostOf, onWorkersDev } from "@/gate/address";
import type { GateSpec } from "@/gate/spec";
import { registrationMessage } from "@/shared/templates/registration";
import { render } from "@/shared/templates/render";
import { markdownText } from "@/shared/templates/text";
import { AVATAR_MODEL } from "@/train";
import agentsSource from "./AGENTS.md.tpl";
import readmeSource from "./README.md.tpl";

/** The models a gate pays for, as a sentence names them, each once. */
function modelsOf({ builtins: { admin, onboarding } }: GateSpec): string {
  const chat = [...new Set([admin.model.id, onboarding.model.id])]
    .map((id) => `\`${id}\``)
    .join(" and ");
  return `${chat} for its agents, and \`${admin.avatarModel?.id ?? AVATAR_MODEL}\` for avatars`;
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
      MODELS: modelsOf(spec)
    }
  });
}

/** `AGENTS.md`: how to work in a generated gate. */
export const agentsMd = ({ name }: GateSpec): string =>
  render(agentsSource, { tokens: { NAME: name } });
