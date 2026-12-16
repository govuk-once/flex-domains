import { describe, expect, it } from "vitest";

import { testClient } from "./client.ts";

const client = await testClient();

describe("PATCH /v1/users/me/notifications", () => {
  it("answers with the caller's preferences as UDP holds them", async () => {
    const response = await client.patch("/v1/users/me/notifications", {
      consentStatus: "accepted",
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      consentStatus: "accepted",
      pushId: expect.any(String) as unknown,
    });
  });

  it.each([
    ["a consent the app doesn't send", { consentStatus: "maybe" }],
    ["no consent", {}],
  ])("refuses %s", async (_, body) => {
    const response = await client.patch("/v1/users/me/notifications", body);

    expect(response.status).toBe(400);
  });
});
