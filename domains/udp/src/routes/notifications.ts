import type { Handler } from "@govuk-once/flex-domain-sdk";
import { badGateway } from "@govuk-once/flex-domain-sdk";

import { failure, notificationsFrom } from "../responses.ts";

// Sets whether the caller agrees to receive notifications. The gateway sets whose preferences
// they are, and the push ID written with them, from the caller token.
export const updateNotifications: Handler<
  "PATCH /v1/users/me/notifications"
> = async ({ body: { consentStatus }, gateways: { udp }, log }) => {
  const preferences = await udp.updateNotificationPreferences({
    payload: { data: { consentStatus } },
  });
  if (!preferences.ok) {
    return failure("updateNotificationPreferences", preferences, log);
  }

  const notifications = notificationsFrom(preferences, log);
  if (notifications === undefined) return badGateway();

  return { status: 200, body: notifications };
};
