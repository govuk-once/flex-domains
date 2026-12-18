import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { describe, expect, it } from "vitest";

import domain from "../src/domain.ts";
import { UserSchema } from "../src/schemas.ts";

// Against the deployed domain only, through UDP's deployed gateway to UDP itself. Each run's
// callers are new test users, whom UDP holds no record for until their first visit.
const client = await createTestClient(domain, {
  gateways: "deployed",
  callers: ["second"],
});

const userOf = async (response: Response) => {
  expect(response.status).toBe(200);
  return UserSchema.parse(await response.json());
};

describe("the caller's record in UDP", () => {
  it("is created on their first visit, and keeps the consent they choose", async () => {
    const created = await userOf(await client.get("/v1/users/me"));
    expect(created.notifications.consentStatus).toBe("unknown");

    const updated = await client.patch("/v1/users/me/notifications", {
      consentStatus: "accepted",
    });
    expect(updated.status).toBe(200);
    expect(await updated.json()).toEqual({
      consentStatus: "accepted",
      pushId: created.notifications.pushId,
    });

    expect(await userOf(await client.get("/v1/users/me"))).toEqual({
      ...created,
      notifications: { ...created.notifications, consentStatus: "accepted" },
    });
  });

  // The platform sets the callers' IDs, so the test compares them rather than naming them.
  it("is each caller's own", async () => {
    const first = await userOf(await client.get("/v1/users/me"));
    const second = await userOf(await client.as("second").get("/v1/users/me"));

    expect(second.userId).not.toBe(first.userId);
    expect(second.notifications.pushId).not.toBe(first.notifications.pushId);
    expect(second.notifications.consentStatus).toBe("unknown");
  });
});
