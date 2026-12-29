import type { CliHarness } from "../../spec";
import { render } from "../../../shared/templates/render";
import { CLI_KINDS } from "./kinds";
import source from "./driver.ts.tpl";

/** `<dir>/driver.ts`: what the container's daemon runs. */
export const cliDriverTs = (harness: CliHarness): string =>
  render(source, {
    tokens: {
      DRIVER_FN: CLI_KINDS[harness].driverFn,
      LABEL: CLI_KINDS[harness].label,
      HARNESS: CLI_KINDS[harness].harness
    }
  });
