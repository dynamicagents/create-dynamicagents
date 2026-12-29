import tseslint from "typescript-eslint";

const LINTED_FILES = ["src/**/*.ts"];

/**
 * The boundary inside this package. What every kind of project shares knows
 * none of them: an agent's rule reaching it would be a gate's too.
 */
const SHARED_MESSAGE =
  "src/shared is every kind's: take what one kind differs in as a parameter, " +
  "never by importing it.";

/**
 * An import goes down (`./`) or starts at the root (`@/`), so that moving a
 * file changes who imports it and nothing it imports. `package.json` is the one
 * file outside `src/`, where `@/` does not reach.
 */
const NO_CLIMBING = {
  regex: String.raw`^\.\.(?!(?:/\.\.)*/package\.json$)`,
  message: "Import it from the root of src/, as `@/…`."
};

export default tseslint.config(
  {
    extends: [...tseslint.configs.recommended],
    files: LINTED_FILES,
    rules: {
      "no-restricted-imports": ["error", { patterns: [NO_CLIMBING] }],
      "@typescript-eslint/no-explicit-any": "error",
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
    // A rule set twice is replaced, not merged, so this one repeats the above.
    files: ["src/shared/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            NO_CLIMBING,
            {
              group: ["**/agent/**", "**/gate/**", "**/cli/**"],
              message: SHARED_MESSAGE
            }
          ]
        }
      ]
    }
  },
  {
    // Type-aware pass — enables @deprecated detection without switching the
    // whole config to recommendedTypeChecked and its stricter rule set.
    files: LINTED_FILES,
    plugins: { "@typescript-eslint": tseslint.plugin },
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname
      }
    },
    rules: {
      "@typescript-eslint/no-deprecated": "error"
    }
  },
  {
    ignores: ["dist/", "node_modules/"]
  }
);
