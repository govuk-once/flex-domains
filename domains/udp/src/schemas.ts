import { z } from "zod";

// The shapes the GOV.UK app reads and sends, as it did before the domain moved to this platform.

const ConsentStatusSchema = z.enum(["unknown", "accepted", "denied"]);

// The app registers for notifications under the push ID, so it must always have one.
export const NotificationsSchema = z.object({
  consentStatus: ConsentStatusSchema,
  pushId: z.string().min(1),
});

export const UserSchema = z.object({
  userId: z.string().min(1),
  notifications: NotificationsSchema,
});

// UDP holds the preferences under `data`, in what it is sent and what it answers.
export const NotificationsBodySchema = z
  .strictObject({ consentStatus: ConsentStatusSchema })
  .transform((data) => ({ data }));

export const UdpNotificationsSchema = z
  .object({ data: NotificationsSchema })
  .transform(({ data }) => data)
  .pipe(NotificationsSchema);
