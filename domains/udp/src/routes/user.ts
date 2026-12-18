import type { Handler } from "@govuk-once/flex-domain-sdk";
import { badGateway } from "@govuk-once/flex-domain-sdk";

import { notificationsFrom } from "../responses.ts";

// The caller's notification preferences, and their ID, which the app reads as it starts. A caller
// UDP holds no preferences for is on their first visit: their record is created, with a consent
// of `unknown` until they choose. The gateway sets whose record each call is, and the push ID that
// is written, from the caller token, so no call names the caller.
//
// A call UDP refuses is returned as it is, and the SDK answers it by its code: a timeout with a
// 504, an upstream that is unavailable with a 503, and every other with a 502. The route declares
// no 404, so a `NOT_FOUND` past the first visit's is a 502 too.
export const getUser: Handler<"GET /v1/users/me"> = async ({
  gateways: { udp },
  log,
}) => {
  let preferences = await udp.getNotificationPreferences();

  if (!preferences.ok && preferences.error.code === "NOT_FOUND") {
    log.info("Creating the caller's record in UDP");

    // UDP leaves a record that exists as it is, so a caller with a record but no preferences
    // comes to no harm.
    const created = await udp.createUser();
    if (!created.ok) return created;

    preferences = await udp.updateNotificationPreferences({
      payload: { data: { consentStatus: "unknown" } },
    });
    if (!preferences.ok) return preferences;
  }
  if (!preferences.ok) return preferences;

  const notifications = notificationsFrom(preferences, log);
  if (notifications === undefined) return badGateway();

  // The handler is given nothing of its caller, so their ID is read back from the identity UDP
  // made for them in the app's namespace when it created their record.
  const identity = await udp.getIdentity();
  if (!identity.ok) return identity;

  return {
    status: 200,
    body: { userId: identity.data.serviceId, notifications },
  };
};
