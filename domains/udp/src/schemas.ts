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

export const NotificationsBodySchema = z.strictObject({
  consentStatus: ConsentStatusSchema,
});
