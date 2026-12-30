import { hostOf, onWorkersDev } from "@/gate/address";
import type { GateSpec } from "@/gate/spec";
import { render } from "@/shared/templates/render";
import { COMPATIBILITY_DATE } from "@/train";
import source from "./wrangler.jsonc.tpl";

/**
 * `wrangler.jsonc`: this gate's own deployment.
 *
 * What holds a name of any length is written expanded in the template, which
 * prettier keeps, so no value here decides the layout.
 */
export const wranglerJsonc = ({ name, address, slack }: GateSpec): string =>
  render(source, {
    when: { workersDev: onWorkersDev(address) },
    tokens: {
      NAME: name,
      COMPATIBILITY_DATE,
      HOST: hostOf(address),
      ADDRESS: address,
      TEAM_ID: slack.teamId,
      ADMIN_CHANNEL_ID: slack.adminChannelId
    }
  });
