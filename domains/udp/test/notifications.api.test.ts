import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { describe, expect, it } from "vitest";

import domain from "../src/domain.ts";

// In process, and against the deployed domain, with UDP's gateway answered by its mock.
const client = await createTestClient(domain, { gateways: "mocked" });

describe("PATCH /v1/users/me/notifications", () => {
  // UDP's fixture answers a write with the consent it was sent.
  it.each(["accepted", "denied", "unknown"])(
    "sets the caller's consent to %s",
    async (consentStatus) => {
      const response = await client.patch("/v1/users/me/notifications", {
        consentStatus,
      });

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        consentStatus,
        pushId: expect.any(String) as unknown,
      });
    },
  );

  it.each([
    ["a consent the app doesn't send", { consentStatus: "maybe" }],
    ["no consent", {}],
    [
      "a field beside the consent",
      { consentStatus: "accepted", pushId: "mine" },
    ],
  ])("refuses %s", async (_, body) => {
    const response = await client.patch("/v1/users/me/notifications", body);

    expect(response.status).toBe(400);
  });

  it.each([
    ["refuses the write", "UPSTREAM_REJECTED", 502],
    ["times out", "UPSTREAM_TIMEOUT", 504],
    ["is unavailable", "UPSTREAM_UNAVAILABLE", 503],
    ["holds a consent the app doesn't know", "mock-unknown-consent", 502],
  ] as const)("answers when UDP %s", async (_, answer, status) => {
    const response = await client
      .answering({ udp: { updateNotificationPreferences: answer } })
      .patch("/v1/users/me/notifications", { consentStatus: "denied" });

    expect(response.status).toBe(status);
  });
});
