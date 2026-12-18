import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { describe, expect, it } from "vitest";

import domain from "../src/domain.ts";

// In process, and against the deployed domain, with UNS's gateway answered by its mock.
const client = await createTestClient(domain, { gateways: "mocked" });

// UNS's fixtures hold two notifications for every caller, and none with the ID `mock-not-found`.
const PATH = "/v1/notifications/mock-notification-0001";
const MISSING = "/v1/notifications/mock-not-found";

const failures = [
  ["is rate limited", "RATE_LIMITED", 429],
  ["times out", "UPSTREAM_TIMEOUT", 504],
  ["is unavailable", "UPSTREAM_UNAVAILABLE", 503],
  ["refuses the call", "UPSTREAM_REJECTED", 502],
  ["fails", "UPSTREAM_ERROR", 502],
] as const;

describe("GET /v1/notifications", () => {
  it("lists the caller's notifications", async () => {
    const response = await client.get("/v1/notifications");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      {
        NotificationID: "mock-notification-0001",
        Status: "RECEIVED",
        NotificationTitle: "Your vehicle tax is due",
        NotificationBody: "Tax your vehicle by 1 January.",
        DispatchedDateTime: "2026-12-01T09:00:00.000Z",
        MessageTitle: "Vehicle tax reminder",
        MessageBody:
          "The vehicle tax for your car runs out on 1 January. You can tax it online.",
        Metadata: { Sender: { DisplayName: "DVLA" } },
      },
      {
        NotificationID: "mock-notification-0002",
        Status: "READ",
        NotificationTitle: "Welcome to the GOV.UK app",
        NotificationBody: "Find out what you can do in the app.",
        DispatchedDateTime: "2026-11-20T14:30:00.000Z",
        Metadata: { Sender: { DisplayName: "GOV.UK" } },
      },
    ]);
  });

  it.each([...failures, ["finds nothing", "NOT_FOUND", 502]] as const)(
    "answers when UNS %s",
    async (_, answer, status) => {
      const response = await client
        .answering({ uns: { getNotifications: answer } })
        .get("/v1/notifications");

      expect(response.status).toBe(status);
    },
  );
});

describe("GET /v1/notifications/{notificationId}", () => {
  it("reads one of the caller's notifications", async () => {
    const response = await client.get(PATH);

    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      NotificationID: "mock-notification-0001",
      DispatchedDateTime: "2026-12-01T09:00:00.000Z",
      Metadata: { Sender: { DisplayName: "DVLA" } },
    });
  });

  it("answers 404 for a notification UNS doesn't hold for the caller", async () => {
    expect((await client.get(MISSING)).status).toBe(404);
  });

  it.each(failures)("answers when UNS %s", async (_, answer, status) => {
    const response = await client
      .answering({ uns: { getNotification: answer } })
      .get(PATH);

    expect(response.status).toBe(status);
  });
});

describe("PATCH /v1/notifications/{notificationId}/status", () => {
  it.each(["READ", "MARKED_AS_UNREAD"])(
    "marks a notification %s",
    async (Status) => {
      const response = await client.patch(`${PATH}/status`, { Status });

      expect(response.status).toBe(202);
    },
  );

  it.each([
    ["a status the app doesn't send", { Status: "RECEIVED" }],
    ["an unknown status", { Status: "HIDDEN" }],
    ["no status", {}],
    ["a field beside the status", { Status: "READ", pushId: "mine" }],
  ])("refuses %s", async (_, body) => {
    const response = await client.patch(`${PATH}/status`, body);

    expect(response.status).toBe(400);
  });

  it("answers 404 for a notification UNS doesn't hold for the caller", async () => {
    const response = await client.patch(`${MISSING}/status`, {
      Status: "READ",
    });

    expect(response.status).toBe(404);
  });

  it.each(failures)("answers when UNS %s", async (_, answer, status) => {
    const response = await client
      .answering({ uns: { updateNotificationStatus: answer } })
      .patch(`${PATH}/status`, { Status: "READ" });

    expect(response.status).toBe(status);
  });
});

describe("DELETE /v1/notifications/{notificationId}", () => {
  it("deletes one of the caller's notifications", async () => {
    expect((await client.delete(PATH)).status).toBe(204);
  });

  it("answers 404 for a notification UNS doesn't hold for the caller", async () => {
    expect((await client.delete(MISSING)).status).toBe(404);
  });

  it.each(failures)("answers when UNS %s", async (_, answer, status) => {
    const response = await client
      .answering({ uns: { deleteNotification: answer } })
      .delete(PATH);

    expect(response.status).toBe(status);
  });
});
