import type { CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { CLI_KINDS } from "./kinds";
import source from "./daemon.ts.tpl";

/** `<dir>/daemon.ts`: the container's entrypoint. */
export const cliDaemonTs = (harness: CliHarness): string =>
  render(source, { tokens: { LABEL: CLI_KINDS[harness].label } });
