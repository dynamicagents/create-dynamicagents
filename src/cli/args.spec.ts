import { describe, expect, it } from "vitest";
import { OPTIONS, read, type Flags } from "./args";

/**
 * Reading the command line, and the reason it is a module: `src/cli.ts` runs
 * the whole CLI on import and exits out of it, so with the parse inline in the
 * bin there was nothing here a spec could reach, which is how `--help` came to
 * be an unknown option and how a mistyped flag came to be told there was no
 * terminal to ask in.
 */

const run = (
  ...args: string[]
): { flags: Flags; positionals: readonly string[] } => {
  const parsed = read(args);
  if (parsed.want !== "run") {
    throw new Error(`expected a run, got "${parsed.want}"`);
  }
  return parsed;
};

const trouble = (...args: string[]) => {
  const parsed = read(args);
  if (parsed.want !== "trouble") {
    throw new Error(`expected trouble, got "${parsed.want}"`);
  }
  return parsed.trouble;
};

const said = (...args: string[]): string => {
  const problem = trouble(...args);
  if (!("message" in problem)) {
    throw new Error("expected node's own message");
  }
  return problem.message;
};

const unknown = (...args: string[]): readonly string[] => {
  const problem = trouble(...args);
  if (!("unknown" in problem)) {
    throw new Error("expected unknown flags");
  }
  return problem.unknown;
};

describe("read", () => {
  it("answers --help and --version, long and short", () => {
    expect(read(["--help"]).want).toBe("help");
    expect(read(["-h"]).want).toBe("help");
    expect(read(["--version"]).want).toBe("version");
    expect(read(["-v"]).want).toBe("version");
  });

  it("answers either one wherever it sits", () => {
    expect(read(["agent", "think", "--yes", "--help"]).want).toBe("help");
  });

  it("reads help when both are asked for", () => {
    // Somebody who asked for both wants something to read.
    expect(read(["--version", "--help"]).want).toBe("help");
  });

  it("keeps --help as a value where a flag takes one", () => {
    // Which is why these are options rather than a scan of argv: only the
    // parser knows that this is a blueprint's path, however odd a one.
    expect(run("--blueprint=--help").flags.blueprint).toBe("--help");
    // Spelled with a space it is nobody's guess, and node says so and says how
    // to spell it instead.
    expect(said("--blueprint", "--help")).toMatch(/ambiguous/);
  });

  it("takes every flag it declares", () => {
    // Driven from the table, so a flag added there and forgotten here fails.
    // `--init-blueprint` takes none of the others beside it, so it is read on
    // its own.
    const alone = ["help", "version", "init-blueprint"];
    expect(run("--init-blueprint").flags["init-blueprint"]).toBe(true);
    const asked = Object.entries(OPTIONS).filter(
      ([key]) => !alone.includes(key)
    );
    const { flags } = run(
      ...asked.flatMap(([key, option]) =>
        option.type === "string" ? [`--${key}`, "x"] : [`--${key}`]
      )
    );
    for (const [key, option] of asked) {
      expect(flags[key as keyof Flags], key).toBe(
        option.type === "string" ? "x" : true
      );
    }
  });

  it("takes a folder beside --init-blueprint as any run does", () => {
    // An argument or `--dir`, and never the flag's own value, so the folder a
    // project was named for is the one its starter goes in.
    for (const [args, folder] of [
      [["agent", "think", "support", "--init-blueprint"], "support"],
      [["agent", "think", "--init-blueprint", "support"], "support"],
      [["agent", "think", "--init-blueprint"], undefined]
    ] as const) {
      const { flags, positionals } = run(...args);
      expect(flags["init-blueprint"]).toBe(true);
      expect(positionals[2]).toBe(folder);
    }
    expect(run("--init-blueprint", "--dir", "support").flags.dir).toBe(
      "support"
    );
    expect(said("--init-blueprint=support")).toContain("--init-blueprint");
  });

  it("refuses beside --init-blueprint what it would otherwise ignore", () => {
    // It writes a starter and stops: a blueprint to create from, or a dry run,
    // asks for more than that.
    expect(trouble("--init-blueprint", "--blueprint", "x.jsonc")).toEqual({
      beside: ["--blueprint"]
    });
    expect(trouble("--init-blueprint", "--dry-run", "--dir", "d")).toEqual({
      beside: ["--dry-run"]
    });
    expect(run("--init-blueprint", "--yes").flags.yes).toBe(true);
  });

  it("keeps the positionals in order, flags between them or not", () => {
    expect(run("agent", "think", "support").positionals).toEqual([
      "agent",
      "think",
      "support"
    ]);
    expect(run("agent", "--yes", "think").positionals).toEqual([
      "agent",
      "think"
    ]);
  });

  it("names a flag it does not take", () => {
    expect(unknown("--hepl")).toEqual(["--hepl"]);
    expect(unknown("-x")).toEqual(["-x"]);
  });

  it("names every flag it does not take, not only the first", () => {
    // A strict parse throws on the first one it meets; the second lex is what
    // sees the rest of them.
    expect(unknown("--hepl", "--bleuprint")).toEqual(["--hepl", "--bleuprint"]);
  });

  it("names none of the flags it does take", () => {
    // The second lex is not strict, so `-h` resolves through the table rather
    // than looking like a flag nobody declared.
    expect(unknown("-h", "--hepl")).toEqual(["--hepl"]);
  });

  it("takes none of the flags an agent's blueprint answers now", () => {
    // What the agent is lives in its blueprint, so these are named as flags
    // this does not take rather than quietly ignored.
    expect(unknown("--name", "x", "--subagent", "--browser")).toEqual([
      "--name",
      "--subagent",
      "--browser"
    ]);
  });

  it("passes node's own diagnosis for a value that will not parse", () => {
    // Accurate and short, unlike its unknown-option advice.
    expect(said("--yes=foo")).toMatch(/does not take an argument/);
    expect(said("--blueprint")).toMatch(/argument missing/);
  });
});
