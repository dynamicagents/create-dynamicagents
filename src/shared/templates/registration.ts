/**
 * What somebody sends Agents Admin to put an agent on a gate, as both sides'
 * READMEs show it: the agent's, where it is read after a deploy, and the gate's,
 * where it is read before there is an agent at all.
 *
 * One sentence for each thing Agents Admin does: approve the domain, register the
 * agent there, and allow it in a channel. It asks for whatever is missing, so this
 * holds all it would ask for.
 */
export const registrationMessage = (agent: {
  /** The agent's tenant id, which is its name on the gate too. */
  tenant: string;
  /** The host its Worker answers on, with a placeholder where nobody knows yet. */
  host: string;
}): string =>
  [
    `Approve the domain ${agent.host}.`,
    `Register the agent ${agent.tenant} at https://${agent.host}, with the tenant id ${agent.tenant}, woken when it is mentioned.`,
    "Allow it in #your-channel."
  ].join("\n");
