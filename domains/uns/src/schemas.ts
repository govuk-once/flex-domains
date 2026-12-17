import { z } from "zod";

// The shapes the GOV.UK app reads and sends, as it did before the domain moved to this platform.
// The iOS and Android apps read the same fields of a notification, and send the same statuses.

const fields = {
  NotificationID: z.string().min(1),
  NotificationTitle: z.string(),
  NotificationBody: z.string(),
  // The app shows these in place of the title and body where UNS has them.
  MessageTitle: z.string().optional(),
  MessageBody: z.string().optional(),
  // The app reads any status but `READ` as unread, so one UNS adds later reads as unread too.
  Status: z.string().min(1),
  Metadata: z.object({ Sender: z.object({ DisplayName: z.string() }) }),
};

// The iOS app reads a date only with its milliseconds, in UTC, as `toISOString` writes one.
export const NotificationSchema = z.object({
  ...fields,
  DispatchedDateTime: z.iso.datetime({ precision: 3 }),
});

export const NotificationsSchema = z.array(NotificationSchema);

// A notification as UNS answers with it. UNS may write a date in any ISO 8601 form, so it is
// rewritten as the app reads one, and the fields the app doesn't read are dropped.
export const UnsNotificationSchema = z
  .object({ ...fields, DispatchedDateTime: z.iso.datetime({ offset: true }) })
  .transform((notification) => ({
    ...notification,
    DispatchedDateTime: new Date(notification.DispatchedDateTime).toISOString(),
  }));

export const NotificationParamsSchema = z.object({
  notificationId: z.string().min(1),
});

// The app marks a notification read, or unread again, and sends nothing else.
export const StatusBodySchema = z.strictObject({
  Status: z.enum(["READ", "MARKED_AS_UNREAD"]),
});
