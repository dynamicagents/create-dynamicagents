/** The project's files that no blueprint changes, each a `.tpl` beside this. */
import envExampleSource from "./env.example.tpl";
import vitestConfigSource from "./vitest.config.ts.tpl";

/** `.env.example`: the four secrets, and why there is none for a model. */
export const envExample = envExampleSource;

/** `vitest.config.ts`: the suite in workerd, on the project's own configuration. */
export const vitestConfigTs = vitestConfigSource;
