import type { RequestContext } from "@govuk-once/flex-domain-sdk";
import type { GetNotificationPreferencesResult } from "@govuk-once/flex-gateway-udp-client";

import { NotificationsSchema } from "./schemas.ts";

type Log = RequestContext["log"];

/**
 * The caller's notification preferences, as the app reads them, from what UDP holds. UDP keeps
 * whatever it was sent, so a record without a push ID, or with a consent the app doesn't know, is
 * UDP's fault and not the caller's.
 */
export function notificationsFrom(
  { data: { data } }: GetNotificationPreferencesResult,
  log: Log,
) {
  const notifications = NotificationsSchema.safeParse(data);

  if (!notifications.success) {
    log.warn("udp holds notification preferences the app can't read");
    return undefined;
  }
  return notifications.data;
}
