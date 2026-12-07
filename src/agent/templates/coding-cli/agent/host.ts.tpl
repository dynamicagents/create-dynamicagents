import { TaskHost } from "@dynamicagents/agents-core/task";
import { copy } from "@/copy";

/**
 * The coding-cli tenant's task host: it owns each A2A task, and
 * `CodingCliWorkflow` (`./workflow.ts`) runs it. The mechanism is core's `/task`.
 */
export class CodingCliHost extends TaskHost<Env> {
  protected readonly copy = copy;
  protected readonly workflowBinding: string = "CODING_CLI_WORKFLOW";
  protected readonly hostBinding: string = "CodingCliHost";
}
