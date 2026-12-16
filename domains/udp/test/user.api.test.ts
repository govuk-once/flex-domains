import { describe, expect, it } from "vitest";

import { testClient } from "./client.ts";

const client = await testClient(["second"]);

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
});
