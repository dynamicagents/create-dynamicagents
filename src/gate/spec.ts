/**
 * What one `npm create dynamicagents gate` run decides. Pure data: every
 * template is a function of this, so a spec can build one and read what would be
 * written without a process.
 *
 * A run decides it from a blueprint file (`./blueprint/`), and
 * `./blueprint/to-spec.ts` is the one thing that builds a {@link GateSpec}.
 */

/**
 * The adapters a gate can have, in the order the CLI offers them: each is a
 * subpath of `@dynamicagents/gates-adapters`, under its name there.
 */
export const ADAPTERS = ["slack"] as const;

export type Adapter = (typeof ADAPTERS)[number];

/** What a gate decides about one of the agents it comes with. */
export interface BuiltinSpec {
  model: { id: string; effort?: string };
  /** Text for the end of its soul, or none. */
  addToSoul?: string;
}

/** The model Agents Admin makes avatars with, in place of the package's own. */
export interface AvatarModel {
  id: string;
  /** What else to send it, in that model's own names. */
  input?: Readonly<Record<string, string | number | boolean>>;
}

export interface AdminSpec extends BuiltinSpec {
  avatarModel?: AvatarModel;
}

export interface GateSpec {
  /**
   * The Worker's name and the project's directory, and what every Workflow's
   * name starts with.
   */
  name: string;
  adapter: Adapter;
  /**
   * `https://` and a host, with nothing after it. Agents know the gate by it, so
   * changing it later is a move and not an edit: the generated README has the
   * steps.
   */
  address: string;
  slack: {
    /** The app's name in Slack, and its bot's. */
    appName: string;
    /** The workspace, `T…`. */
    teamId: string;
    /** The channel whose people administer the gate, `C…` or `G…`. */
    adminChannelId: string;
  };
  builtins: { admin: AdminSpec; onboarding: BuiltinSpec };
}
