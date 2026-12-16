// What UDP's fixtures don't answer: a caller with no record yet, and UDP's refusals. Each test
// answers some of the gateway's operations itself and leaves the rest to the mock, so these run in
// process only, and are not `.api.test.ts` files.

import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import type { GatewayClient } from "@govuk-once/flex-gateway-client";
import type {
  ErrorResponse,
  Operations,
} from "@govuk-once/flex-gateway-udp-client";
import { createMockUdpClient } from "@govuk-once/flex-gateway-udp-client/mock";
import { describe, expect, it, vi } from "vitest";

import domain from "../src/domain.ts";

type UdpClient = GatewayClient<Operations>;

const refused = (code: ErrorResponse["error"]["code"]): ErrorResponse => ({
  ok: false,
  error: { code },
});

/** A client that sends through UDP's mock, except for the operations `answers` gives. */
async function clientAnswering(answers: Partial<UdpClient>) {
  const udp = Object.assign(() => ({ ...createMockUdpClient(), ...answers }), {
    gatewayId: createMockUdpClient.gatewayId,
  });
  return createTestClient(domain, { gateways: { udp } });
}

describe("GET /v1/users/me", () => {
  it("creates the record of a caller on their first visit, with an unknown consent", async () => {
    const createUser = vi.fn(createMockUdpClient().createUser);
    const update = vi.fn(createMockUdpClient().updateNotificationPreferences);
    const client = await clientAnswering({
      getNotificationPreferences: () => Promise.resolve(refused("NOT_FOUND")),
      createUser,
      updateNotificationPreferences: update,
    });

    const response = await client.get("/v1/users/me");

    expect(response.status).toBe(200);
    expect(createUser).toHaveBeenCalledOnce();
    expect(update).toHaveBeenCalledWith({
      payload: { data: { consentStatus: "unknown" } },
    });
  });

  it("creates nothing for a caller UDP holds preferences for", async () => {
    const createUser = vi.fn(createMockUdpClient().createUser);
    const client = await clientAnswering({ createUser });

    await client.get("/v1/users/me");

    expect(createUser).not.toHaveBeenCalled();
  });

  it.each([
    [
      "the read",
      {
        getNotificationPreferences: () =>
          Promise.resolve(refused("UPSTREAM_ERROR")),
      },
    ],
    [
      "the user's creation",
      {
        getNotificationPreferences: () => Promise.resolve(refused("NOT_FOUND")),
        createUser: () => Promise.resolve(refused("UPSTREAM_REJECTED")),
      },
    ],
    [
      "the preferences' creation",
      {
        getNotificationPreferences: () => Promise.resolve(refused("NOT_FOUND")),
        updateNotificationPreferences: () =>
          Promise.resolve(refused("UPSTREAM_REJECTED")),
      },
    ],
    [
      "the identity's read",
      { getIdentity: () => Promise.resolve(refused("NOT_FOUND")) },
    ],
  ] as [string, Partial<UdpClient>][])(
    "answers with a 502 when UDP refuses %s",
    async (_, answers) => {
      const client = await clientAnswering(answers);

      const response = await client.get("/v1/users/me");

      expect(response.status).toBe(502);
    },
  );

  it("answers with a 504 when UDP times out", async () => {
    const client = await clientAnswering({
      getNotificationPreferences: () =>
        Promise.resolve(refused("UPSTREAM_TIMEOUT")),
    });

    const response = await client.get("/v1/users/me");

    expect(response.status).toBe(504);
  });

  it("answers with a 502 when UDP holds preferences without a push ID", async () => {
    const client = await clientAnswering({
      getNotificationPreferences: () =>
        Promise.resolve({
          ok: true,
          outcome: "ok",
          data: { data: { consentStatus: "accepted" } },
        }),
    });

    const response = await client.get("/v1/users/me");

    expect(response.status).toBe(502);
  });
});

describe("PATCH /v1/users/me/notifications", () => {
  it("answers with a 502 when UDP refuses the write", async () => {
    const client = await clientAnswering({
      updateNotificationPreferences: () =>
        Promise.resolve(refused("UPSTREAM_REJECTED")),
    });

    const response = await client.patch("/v1/users/me/notifications", {
      consentStatus: "denied",
    });

    expect(response.status).toBe(502);
  });

  it("answers with a 502 when UDP holds a consent the app doesn't know", async () => {
    const client = await clientAnswering({
      updateNotificationPreferences: () =>
        Promise.resolve({
          ok: true,
          outcome: "ok",
          data: { data: { consentStatus: "withdrawn", pushId: "a-push-id" } },
        }),
    });

    const response = await client.patch("/v1/users/me/notifications", {
      consentStatus: "denied",
    });

    expect(response.status).toBe(502);
  });
});
