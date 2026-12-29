/**
 * The gate's one address: what it may be, and what it says about the deployment.
 *
 * Agents trust a gate by its address alone, comparing it letter by letter with
 * the ones they accept, and fetch the keys it signs with from there. So it is
 * `https://` and a host with nothing after it, which is all gates-core takes, and
 * it is never `workers.dev` itself, which belongs to no one gate.
 */

const WORKERS_DEV = "workers.dev";
const EXAMPLE = "`https://acme-gate.acme.workers.dev`";

const LABEL = "[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?";
/** The last label starts with a letter, which an IP address's never does. */
const TOP = "[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?";

/**
 * An address, on its own: `<gate>.<account>.workers.dev`, or a domain that has
 * nothing to do with `workers.dev`. As one pattern, so an editor checks it too.
 * That the first label is this gate's name is {@link nameMismatch}'s.
 */
export const ADDRESS_RE = new RegExp(
  String.raw`^https://(?:${LABEL}\.${LABEL}\.workers\.dev|(?!(?:[^.]+\.)*workers\.dev$)(?:${LABEL}\.)+${TOP})$`
);

/** The host of an address {@link addressProblem} accepted. */
export const hostOf = (address: string): string =>
  address.slice("https://".length);

export const onWorkersDev = (address: string): boolean =>
  hostOf(address).endsWith(`.${WORKERS_DEV}`);

/** Why `value` is not a gate's address, or `undefined` when it is one. */
export function addressProblem(value: string): string | undefined {
  if (ADDRESS_RE.test(value)) return undefined;
  if (!value.startsWith("https://")) {
    return `It starts with \`https://\`, like ${EXAMPLE}.`;
  }
  const rest = hostOf(value);
  const host = rest.split(/[/?#]/)[0]!;
  if (host !== rest) {
    return "Nothing after the host, not even a slash: agents compare it letter by letter.";
  }
  if (host.includes(":"))
    return "No port: Slack and the agents use https's own.";
  if (host === WORKERS_DEV || host.endsWith(`.${WORKERS_DEV}`)) {
    return `On \`${WORKERS_DEV}\` it is the gate's name, then your account's, like ${EXAMPLE}. \`${WORKERS_DEV}\` itself is everybody's.`;
  }
  return "A domain in lowercase, like `https://agents.example.com`.";
}

/**
 * Why an address on `workers.dev` is not the one a Worker called `name` answers
 * on, or `undefined` when it is, or is on a domain of its own.
 */
export function nameMismatch(
  address: string,
  name: string
): string | undefined {
  if (!onWorkersDev(address)) return undefined;
  const [first, account] = hostOf(address).split(".");
  return first === name
    ? undefined
    : `On \`${WORKERS_DEV}\` a Worker answers under its own name, and this gate's is \`${name}\`: \`https://${name}.${account}.${WORKERS_DEV}\`.`;
}
