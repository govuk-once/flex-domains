import type { RequestContext } from "@govuk-once/flex-domain-sdk";
import { badGateway, gatewayTimeout } from "@govuk-once/flex-domain-sdk";
import type { GetNotificationPreferencesResult } from "@govuk-once/flex-gateway-udp-client";

import { NotificationsSchema } from "./schemas.ts";

type Log = RequestContext["log"];

/** A gateway's error envelope: the client answers every failure with one. */
interface ErrorResponse {
  readonly error: { readonly code: string };
}

/**
 * What the caller is answered when UDP's gateway refuses a call. The code goes to the log and
 * nothing of it to the caller. UDP's 409, for a write older than the one it holds, arrives as
 * `UPSTREAM_REJECTED` with every other refusal, so it can't be answered on its own.
 */
export function failure(
  operation: string,
  { error: { code } }: ErrorResponse,
  log: Log,
) {
  log.warn({ code }, `udp refused ${operation}`);

  return code === "UPSTREAM_TIMEOUT" ? gatewayTimeout() : badGateway();
}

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
