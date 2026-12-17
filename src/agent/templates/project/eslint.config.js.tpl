import tseslint from "typescript-eslint";
import da from "@dynamicagents/agents-core/eslint";

const LINTED_FILES = ["src/**/*.ts", "test/**/*.ts"];

export default tseslint.config(
  {
    extends: [...tseslint.configs.recommended],
    files: LINTED_FILES,
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "no-unused-expressions": "off",
      // The Agents SDK's `this.sql`…`` statements are tagged templates run for
      // their side effect; keep the rule for everything else.
      "@typescript-eslint/no-unused-expressions": [
        "error",
        { allowTaggedTemplates: true }
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_"
        }
      ]
    }
  },
  {
    // Type-aware pass — enables @deprecated detection without switching the
    // whole config to recommendedTypeChecked and its stricter rule set.
    files: LINTED_FILES,
    plugins: { "@typescript-eslint": tseslint.plugin, da },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      "@typescript-eslint/no-deprecated": "error",
      // Covers the object-literal keys `no-deprecated` structurally cannot see —
      // every `generateText({ system: … })`-style options bag.
      "da/no-deprecated-object-properties": "error"
    }
  },
  {
    // An agent's `config.ts` is read by its container's daemon too, which
    // `scripts/build-daemon.mjs` bundles for Node: a value it imported would be
    // bundled with it, and one that reaches the Worker fails the daemon at
    // start. Types are erased, so they are what it may import.
    files: ["src/agents/*/config.ts"],
    rules: {
      "@typescript-eslint/no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["*", "./*", "../*", "@/*"],
              allowTypeImports: true,
              message:
                "config.ts is bundled into the container's daemon: import types only."
            }
          ]
        }
      ]
    }
  },
  {
    ignores: [
      "worker-configuration.d.ts",
      "node_modules/",
      ".wrangler/",
      "dist/",
      "container/",
      // Each agent's skills: their authors' files, in any language.
      "src/agents/*/.agents/"
    ]
  }
);
