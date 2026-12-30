import type { GateSpec } from "@/gate/spec";
import { render } from "@/shared/templates/render";
import indexSource from "./index.ts.tpl";
import manifestSource from "./slack-app-manifest.json.tpl";

/** `src/index.ts`: the Worker. Nothing in it is this gate's alone. */
export const indexTs = indexSource;

/**
 * `slack-app-manifest.json`: the Slack app, as Slack takes one pasted: its name,
 * the permissions and events the adapter needs, and this gate's two URLs.
 */
export const slackAppManifest = (spec: GateSpec): string =>
  render(manifestSource, {
    tokens: {
      // The template quotes it, so what goes in is the inside of a JSON string.
      APP_NAME: JSON.stringify(spec.slack.appName).slice(1, -1),
      ADDRESS: spec.address
    }
  });
