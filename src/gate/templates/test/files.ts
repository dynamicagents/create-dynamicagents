/** The project's own suite, each a `.tpl` beside this: nothing in it varies. */
import gateSpecSource from "./gate.spec.ts.tpl";
import setupSource from "./setup.ts.tpl";

/** `test/gate.spec.ts`: a signed Slack message in, and the reply out. */
export const gateSpec = gateSpecSource;

/** `test/setup.ts`: what every spec starts from. */
export const setupTs = setupSource;
