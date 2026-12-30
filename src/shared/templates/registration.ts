/** The names of a gate's own agents, which it gives to no other. */
const BUILT_IN = ["admin", "onboarding"];

/**
 * The name to register an agent under, unless the gate has one called that: its
 * tenant id, or, where that is one of the gate's own agents' names, one like it.
 */
export const nameOnGate = (tenant: string): string =>
  BUILT_IN.includes(tenant) ? `${tenant}-agent` : tenant;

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
  /** Its name on the gate, which people write to call it. */
  name: string;
  /** Its tenant id, which its own Worker answers to. */
  tenant: string;
  /** The host its Worker answers on, with a placeholder where nobody knows yet. */
  host: string;
}): string =>
  [
    `Approve the domain ${agent.host}.`,
    `Register the agent ${agent.name} at https://${agent.host}, with the tenant id ${agent.tenant}, woken when it is mentioned.`,
    "Allow it in #your-channel."
  ].join("\n");
