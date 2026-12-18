import { z } from "zod";

// The shapes the GOV.UK app reads and sends, as it did before the domain moved to this platform.
// The iOS and Android apps read the same fields of a notification, and send the same statuses.

// UNS may write a date in any ISO 8601 form. The iOS app reads one only with its milliseconds, in
// UTC, as `toISOString` writes one, so the date is rewritten as the app reads it.
const DispatchedDateTimeSchema = z.iso
  .datetime({ offset: true })
  .transform((date) => new Date(date).toISOString())
  .pipe(z.iso.datetime({ precision: 3 }));

// A notification as the app reads it, from UNS's. The fields the app doesn't read are dropped.
export const NotificationSchema = z.object({
  NotificationID: z.string().min(1),
  NotificationTitle: z.string(),
  NotificationBody: z.string(),
  // The app shows these in place of the title and body where UNS has them.
  MessageTitle: z.string().optional(),
  MessageBody: z.string().optional(),
  // The app reads any status but `READ` as unread, so one UNS adds later reads as unread too.
  Status: z.string().min(1),
  DispatchedDateTime: DispatchedDateTimeSchema,
  Metadata: z.object({ Sender: z.object({ DisplayName: z.string() }) }),
});

// One notification the app can't read fails the list, as it would fail the app's own decoding.
export const NotificationsSchema = z.array(NotificationSchema);

export const NotificationParamsSchema = z.object({
  notificationId: z.string().min(1),
});

// The app marks a notification read, or unread again, and sends nothing else.
export const StatusBodySchema = z.strictObject({
  Status: z.enum(["READ", "MARKED_AS_UNREAD"]),
});
