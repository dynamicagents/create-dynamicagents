import { env, exports } from "cloudflare:workers";
import type { SlackBuiltinsConfig } from "@dynamicagents/gates-builtins/slack";
import {
  SCRIPTED_REPLY,
  eventually,
  modelOffers,
  stubSlack,
  useScriptedModels
} from "@dynamicagents/gates-builtins/slack/testing";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BUILTINS } from "@/config";

/**
 * The gate, end to end, at the address and in the workspace `wrangler.jsonc`
 * names: a signed Slack message goes in, through the gate to one of its agents,
 * and the reply comes back out to Slack. Only the model is scripted, and Slack
 * stubbed.
 *
 * How the gate and its agents behave is their packages' to test. What is tested
 * here is this Worker: that it installs, exports, binds and configures what they
 * need.
 */

let slack: ReturnType<typeof stubSlack>;
/** How many requests, the gate's and its agents', are still under way. */
let underWay = 0;

useScriptedModels();
beforeEach(() => {
  slack = stubSlack({ origin: env.PUBLIC_ORIGIN, teamId: env.SLACK_TEAM_ID });
  const stubbed = globalThis.fetch;
  vi.stubGlobal("fetch", async (...request: Parameters<typeof fetch>) => {
    underWay++;
    try {
      return await stubbed(...request);
    } finally {
      underWay--;
    }
  });
});
// A reply reaches Slack while the gate is still handling the agent's report that
// brought it, and writes the task's end after it. The next test empties the
// storage, so each one waits until that report is answered.
afterEach(async () => {
  await eventually(() => underWay === 0);
  vi.unstubAllGlobals();
});

describe("a Slack message", () => {
  it("in the admin channel is answered by Agents Admin", async () => {
    await slack.say(env.ADMIN_CHANNEL_ID, "hello");
    await eventually(() => slack.posts.length === 1);
    expect(slack.posts[0]).toMatchObject({
      channel: env.ADMIN_CHANNEL_ID,
      text: SCRIPTED_REPLY
    });
    expect(modelOffers().map((offer) => offer.agent)).toEqual(["admin"]);
  });

  it("sent to the app directly is answered by onboarding", async () => {
    await slack.say("D0123456789", "hello");
    await eventually(() => slack.posts.length === 1);
    expect(slack.posts[0]).toMatchObject({
      channel: "D0123456789",
      text: SCRIPTED_REPLY
    });
    expect(modelOffers().map((offer) => offer.agent)).toEqual(["onboarding"]);
  });

  it("reaches each agent with what `config.ts` adds to its soul", async () => {
    await slack.say(env.ADMIN_CHANNEL_ID, "hello");
    await slack.say("D0123456789", "hello");
    await eventually(() => slack.posts.length === 2);
    const builtins: SlackBuiltinsConfig = BUILTINS;
    for (const agent of ["admin", "onboarding"] as const) {
      const offer = modelOffers().find((offer) => offer.agent === agent);
      expect(offer?.system, agent).toContain(builtins[agent].addToSoul ?? "");
    }
  });

  it("is refused without Slack's signature", async () => {
    const response = await exports.default.fetch(
      new Request(`${env.PUBLIC_ORIGIN}/slack/events`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ type: "url_verification", challenge: "x" })
      })
    );
    expect(response.status).toBe(401);
  });
});

describe("Agents Admin", () => {
  it("reads the gate's registry", async () => {
    await slack.say(env.ADMIN_CHANNEL_ID, "tool:agents_read");
    await eventually(() => slack.posts.length === 1);
    expect(slack.posts[0]?.text).toContain('"name":"onboarding"');
  });

  it("links the documents it writes on this gate's address", async () => {
    await slack.say(
      env.ADMIN_CHANNEL_ID,
      'tool:artifact_create {"title":"Plan","content":"the plan body"}'
    );
    await eventually(() => slack.posts.length === 1);
    const start = `${env.PUBLIC_ORIGIN}/a/document/`;
    const link = slack.posts[0]?.text
      .split(/[^\w.:/-]/)
      .find((word) => word.startsWith(start));
    expect(link).toBeDefined();
    const page = await exports.default.fetch(new Request(link!));
    expect(page.status).toBe(200);
    expect(await page.text()).toContain("the plan body");
  });
});
