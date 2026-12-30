import { describe, expect, it } from "vitest";
import { nameOnGate, registrationMessage } from "./registration";

describe("nameOnGate", () => {
  it("is the tenant id, which is what most agents are called", () => {
    expect(nameOnGate("release-notes")).toBe("release-notes");
  });

  it("is another where the gate has an agent of its own by that name", () => {
    // Agents Admin refuses both, before it so much as looks at the agent.
    expect(nameOnGate("admin")).toBe("admin-agent");
    expect(nameOnGate("onboarding")).toBe("onboarding-agent");
  });
});

describe("registrationMessage", () => {
  it("names the agent on the gate, and its tenant as its Worker knows it", () => {
    const message = registrationMessage({
      name: "admin-agent",
      tenant: "admin",
      host: "admin.acme.workers.dev"
    });
    expect(message).toContain(
      "Register the agent admin-agent at https://admin.acme.workers.dev, with the tenant id admin,"
    );
  });
});
