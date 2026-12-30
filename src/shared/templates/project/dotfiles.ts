/**
 * The files every generated project needs, whatever it is: how it builds,
 * lints, formats and typechecks, and what git ignores and how it checks a file
 * out.
 *
 * Nothing in them names the project, so they are identical in every project of
 * one kind, and a later merge of two agents has nothing to reconcile here. What
 * tells the kinds apart is {@link Holds}. Each is a `.tpl` file, but for the
 * ones with nothing to hold in a file.
 *
 * `tsconfig.json` carries no comments on purpose: prettier's own parser for it
 * is the JSON one, and the explanations that would go in it are in the
 * generated AGENTS.md instead. The toolchain these are written against is
 * pinned in `src/train.ts`.
 */
import { NODE_VERSION } from "@/train";
import { render } from "@/shared/templates/render";
import { jsonFile } from "@/shared/templates/text";
import eslintConfigJsSource from "./eslint.config.js.tpl";
import gitattributesSource from "./gitattributes.tpl";
import gitignoreSource from "./gitignore.tpl";
import prettierignoreSource from "./prettierignore.tpl";
import testTsconfigJsonSource from "./test-tsconfig.json.tpl";
import tsconfigJsonSource from "./tsconfig.json.tpl";

/** What a project holds that these files have to know of. */
export interface Holds {
  /**
   * Agents in folders of their own, `src/agents/<tenant>/`: the skills in each,
   * and what building and testing them writes.
   */
  agents: boolean;
}

/**
 * `tsconfig.json` — the Worker's own sources.
 *
 * A file rather than `jsonFile`, because it has arrays in it: prettier puts a
 * short array on one line and `JSON.stringify` never does.
 */
export const tsconfigJson = tsconfigJsonSource;

/**
 * `test/tsconfig.json` — the suite, which additionally sees `cloudflare:test`.
 * A separate project because those types have no business in the Worker's.
 */
export const testTsconfigJson = testTsconfigJsonSource;

/**
 * `.prettierrc` — the one dotfile still built rather than held, because
 * prettier's parser for an extensionless `.prettierrc` is the **yaml** one. A
 * `.tpl` of it would be checked as yaml here and written as json there, which
 * is two formatters over one file; `jsonFile` is shorter than that argument.
 */
export const prettierrc = jsonFile({ trailingComma: "none" });

/** `.nvmrc` — the pin itself, and nothing else to hold in a file. */
export const nvmrc = `${NODE_VERSION}\n`;

/** `.prettierignore` */
export const prettierignore = ({ agents }: Holds): string =>
  render(prettierignoreSource, { when: { agents } });

/** `.gitignore` */
export const gitignore = ({ agents }: Holds): string =>
  render(gitignoreSource, { when: { agents } });

/** `.gitattributes` */
export const gitattributes = ({ agents }: Holds): string =>
  render(gitattributesSource, { when: { agents } });

/** `eslint.config.js` */
export const eslintConfigJs = ({ agents }: Holds): string =>
  render(eslintConfigJsSource, {
    when: { agents },
    // The list whole, since which entry is last decides the commas.
    tokens: {
      IGNORES: [
        '      "worker-configuration.d.ts"',
        '      "node_modules/"',
        '      ".wrangler/"',
        '      "dist/"',
        ...(agents
          ? [
              '      "container/"',
              "      // Each agent's skills: their authors' files, in any language.\n" +
                '      "src/agents/*/.agents/"'
            ]
          : [])
      ].join(",\n")
    }
  });

/**
 * What `npm run types` runs, writing the `worker-configuration.d.ts` that
 * `tsconfig.json` names. A variable is typed as text rather than as the value it
 * has today: with the value in the types, changing an address in
 * `wrangler.jsonc` fails `npm run check` until somebody writes them again.
 *
 * `wrangler types --check` reads the flag back from the file it checks, so
 * `check` doesn't repeat it.
 */
export const WRANGLER_TYPES = "wrangler types --strict-vars=false";
