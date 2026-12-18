import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { describe, expect, it } from "vitest";

import domain from "../src/domain.ts";

// In process, and against the deployed domain, with UDP's gateway answered by its mock.
const client = await createTestClient(domain, {
  gateways: "mocked",
  callers: ["second"],
});

// A caller UDP holds no preferences for, on their first visit.
const firstVisit = client.answering({
  udp: { getNotificationPreferences: "NOT_FOUND" },
});

describe("GET /v1/users/me", () => {
  it("answers with the caller's ID and notification preferences", async () => {
    const response = await client.get("/v1/users/me");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      userId: expect.any(String) as unknown,
      notifications: {
        consentStatus: "accepted",
        pushId: expect.any(String) as unknown,
      },
    });
  });

  // The platform sets the callers' IDs, so the test compares them rather than naming them.
  it("answers each caller as themselves", async () => {
    const first = await (await client.get("/v1/users/me")).json();
    const second = await (await client.as("second").get("/v1/users/me")).json();

    expect(second).not.toEqual(first);
  });

  // UDP's fixture answers a write with the consent it was sent, so `unknown` is the one written.
  it("creates the record of a caller on their first visit, with an unknown consent", async () => {
    const response = await firstVisit.get("/v1/users/me");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      userId: expect.any(String) as unknown,
      notifications: {
        consentStatus: "unknown",
        pushId: expect.any(String) as unknown,
      },
    });
  });

  it.each([
    ["the user's creation", { createUser: "UPSTREAM_REJECTED" }],
    [
      "the preferences' creation",
      { updateNotificationPreferences: "UPSTREAM_REJECTED" },
    ],
  ] as const)(
    "answers with a 502 when UDP refuses %s on a first visit",
    async (_, udp) => {
      const response = await firstVisit.answering({ udp }).get("/v1/users/me");

      expect(response.status).toBe(502);
    },
  );

  it.each([
    ["refuses the read", { getNotificationPreferences: "UPSTREAM_ERROR" }, 502],
    ["times out", { getNotificationPreferences: "UPSTREAM_TIMEOUT" }, 504],
    [
      "is unavailable",
      { getNotificationPreferences: "UPSTREAM_UNAVAILABLE" },
      503,
    ],
    [
      "holds preferences without a push ID",
      { getNotificationPreferences: "mock-no-push-id" },
      502,
    ],
    ["holds no identity for the caller", { getIdentity: "NOT_FOUND" }, 502],
  ] as const)("answers when UDP %s", async (_, udp, status) => {
    const response = await client.answering({ udp }).get("/v1/users/me");

    expect(response.status).toBe(status);
  });
});
