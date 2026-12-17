import type { RequestContext } from "@govuk-once/flex-domain-sdk";
import {
  badGateway,
  gatewayTimeout,
  notFound,
  tooManyRequests,
} from "@govuk-once/flex-domain-sdk";

type Log = RequestContext["log"];

/** A gateway's error envelope: the client answers every failure with one. */
interface ErrorResponse {
  readonly error: { readonly code: string };
}

/**
 * What the caller is answered when UNS's gateway refuses a call. The code goes to the log and
 * nothing of it to the caller. UNS's 400 arrives as `UPSTREAM_REJECTED` with its 401 and 403, which
 * refuse the gateway's own credentials, so none of them is the caller's to fix.
 */
export function failure(
  operation: string,
  { error: { code } }: ErrorResponse,
  log: Log,
) {
  log.warn({ code }, `uns refused ${operation}`);

  switch (code) {
    case "RATE_LIMITED":
      return tooManyRequests();
    case "UPSTREAM_TIMEOUT":
      return gatewayTimeout();
    default:
      return badGateway();
  }
}

/**
 * The same, for a call about one notification, which UNS doesn't hold for the caller if it never
 * sent it to them or they deleted it. The Android app reads the 404 as a notification that's gone.
 */
export function notificationFailure(
  operation: string,
  response: ErrorResponse,
  log: Log,
) {
  if (response.error.code === "NOT_FOUND") {
    log.info(`uns holds no such notification for ${operation}`);
    return notFound();
  }
  return failure(operation, response, log);
}

/** Says that UNS answered with a notification the app can't read, which is UNS's fault. */
export function unreadable(operation: string, log: Log) {
  log.warn(`uns answered ${operation} with a notification the app can't read`);
  return badGateway();
}
