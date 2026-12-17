import { describe, expect, it } from "vitest";

import { NotificationSchema, UnsNotificationSchema } from "../src/schemas.ts";

const notification = {
  NotificationID: "n-1",
  Status: "RECEIVED",
  NotificationTitle: "Title",
  NotificationBody: "Body",
  DispatchedDateTime: "2026-12-01T09:00:00.000Z",
  Metadata: { Sender: { DisplayName: "DVLA" } },
};

const read = (fields: object) =>
  UnsNotificationSchema.safeParse({ ...notification, ...fields });

describe("a notification from UNS", () => {
  it.each([
    [
      "without milliseconds",
      "2026-12-01T09:00:00Z",
      "2026-12-01T09:00:00.000Z",
    ],
    ["with an offset", "2026-12-01T10:00:00+01:00", "2026-12-01T09:00:00.000Z"],
    [
      "with microseconds",
      "2026-12-01T09:00:00.123456Z",
      "2026-12-01T09:00:00.123Z",
    ],
  ])("has its date %s written as the app reads one", (_, from, to) => {
    const result = read({ DispatchedDateTime: from });

    expect(result.data?.DispatchedDateTime).toBe(to);
    expect(NotificationSchema.safeParse(result.data).success).toBe(true);
  });

  it("keeps a status the app doesn't know, which it reads as unread", () => {
    expect(read({ Status: "HIDDEN" }).data?.Status).toBe("HIDDEN");
  });

  it("drops the fields the app doesn't read", () => {
    expect(read({ ExternalUserID: "push-id" }).data).not.toHaveProperty(
      "ExternalUserID",
    );
  });

  it.each([
    ["no status", { Status: undefined }],
    ["no sender", { Metadata: {} }],
    ["a date without its zone", { DispatchedDateTime: "2026-12-01T09:00:00" }],
    ["no date", { DispatchedDateTime: undefined }],
  ])("is unreadable with %s", (_, fields) => {
    expect(read(fields).success).toBe(false);
  });
});
