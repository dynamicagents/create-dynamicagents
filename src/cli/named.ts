/**
 * What a blueprint says of the two answers a command line may leave to it: its
 * kind, and the harness or adapter it is for. Pure, so the spec needs no
 * process.
 *
 * Read ahead of the rest of the file, because the two decide which schema the
 * rest is held to. A file that does not say one is a problem with the file,
 * like any other, and never a question: the answer would still be missing from
 * the blueprint, which is refused without it.
 */
import {
  kindMismatch,
  openBlueprint,
  type Mismatch,
  type Problem
} from "@/shared/blueprint/read";
import { READY, type ReadyKind } from "./kinds";
import { notNamed, type Creates } from "./messages";

/** What it creates, or why the file does not say. */
export type Named =
  { ok: true; creates: Creates } | { ok: false; problems: Problem[] };

/** What `source` says it creates. `given` is the kind, where the command said it. */
export function namedIn(source: string, given?: ReadyKind): Named {
  const opened = openBlueprint(source);
  if (!opened.ok) return opened;
  const { record, at } = opened;
  const refuse = (mismatch: Mismatch): Named => ({
    ok: false,
    problems: [at(mismatch)]
  });

  // Before what it runs on, which a file of another kind says under another key.
  const mismatch = given && kindMismatch(record, given.value);
  if (mismatch !== undefined) return refuse(mismatch);

  const kind = given ?? READY.find(({ value }) => value === record.kind);
  if (kind === undefined) {
    const kinds = READY.map(({ value }) => value);
    return refuse({
      key: "kind",
      message: notNamed(record.kind, "something to build", kinds)
    });
  }

  const { key, oneOf } = kind.runsOn;
  const values = kind.offers.map(({ value }) => value);
  const on = values.find((value) => value === record[key]);
  return on === undefined
    ? refuse({ key, message: notNamed(record[key], oneOf, values) })
    : { ok: true, creates: { kind: kind.value, on } };
}
