import type { GateSpec } from "@/gate/spec";
import { render } from "@/shared/templates/render";
import {
  expandedObject,
  objectProp,
  oneOf,
  quoted,
  stringProp,
  templateLiteral
} from "@/shared/templates/text";
import { AVATAR_MODEL, MODELS_URL, MODEL_FAMILIES } from "@/train";
import source from "./config.ts.tpl";

type Builtins = GateSpec["builtins"];
type AvatarModel = NonNullable<Builtins["admin"]["avatarModel"]>;

/** `key: { … }`, one property per line, each already laid out at `indent + 2`. */
const expandedProp = (
  key: string,
  properties: readonly string[],
  indent: number
): string =>
  `${" ".repeat(indent)}${key}: ${expandedObject(properties, indent).trimStart()}`;

/** A number as prettier writes one: `1e21`, where JavaScript says `1e+21`. */
const number = (value: number): string => String(value).replace("e+", "e");

/** `avatarModel`, with whatever its `input` holds. */
function avatarModelProp({ id, input }: AvatarModel, indent: number): string {
  const inner = indent + 2;
  const entries = Object.entries(input ?? {});
  return expandedProp(
    "avatarModel",
    [
      stringProp("id", id, inner, entries.length === 0),
      ...(entries.length === 0
        ? []
        : [
            expandedProp(
              "input",
              entries.map(([key, value], i) =>
                typeof value === "string"
                  ? stringProp(key, value, inner + 2, i === entries.length - 1)
                  : `${" ".repeat(inner + 2)}${key}: ${typeof value === "number" ? number(value) : value}`
              ),
              inner
            )
          ])
    ],
    indent
  );
}

/** What both agents have, as properties. `more` is whether another follows. */
const builtinProps = (
  { model, addToSoul }: Builtins["onboarding"],
  indent: number,
  more = false
): string[] => [
  objectProp(
    "model",
    [
      ["id", quoted(model.id)],
      ...(model.effort === undefined
        ? []
        : [["effort", quoted(model.effort)] as const])
    ],
    indent,
    addToSoul === undefined && !more
  ),
  // A template literal, so prose of several lines reads here as it was written.
  ...(addToSoul === undefined
    ? []
    : [`${" ".repeat(indent)}addToSoul: ${templateLiteral(addToSoul)}`])
];

/** `src/config.ts`: what only a deploy changes, from the blueprint and on its own. */
export function configTs(spec: GateSpec): string {
  const { admin, onboarding } = spec.builtins;
  return render(source, {
    tokens: {
      MODEL_FAMILIES: oneOf(MODEL_FAMILIES.codex),
      MODELS_URL,
      AVATAR_MODEL,
      BUILTINS: [
        expandedProp(
          "admin",
          [
            ...builtinProps(admin, 4, admin.avatarModel !== undefined),
            ...(admin.avatarModel === undefined
              ? []
              : [avatarModelProp(admin.avatarModel, 4)])
          ],
          2
        ),
        expandedProp("onboarding", builtinProps(onboarding, 4), 2)
      ].join(",\n")
    }
  });
}
