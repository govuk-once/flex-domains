// The domain's routes. The platform forwards a request with the path after `/app/uns`, so
// `/app/uns/v1/notifications` arrives here as `/v1/notifications`. `flex build` builds the function
// from the default export.
//
// Each route is a call route: the SDK calls one operation of UNS's gateway, which sets whose
// notifications they are from the caller token, and answers with its result. The response's
// schema rewrites UNS's notifications as the app reads them, and UNS's data that it refuses is
// answered with a 502. A failure is answered by its code: `NOT_FOUND` with a 404 where the route
// declares one, and a 502 where it doesn't; `RATE_LIMITED` with a 429; a timeout with a 504; and
// an upstream that is unavailable with a 503. Every other, UNS's 400 among them, which arrives as
// `UPSTREAM_REJECTED` with its 401 and 403, is answered with a 502, since none is the caller's to
// fix. The Android app reads a 404 as a notification that's gone.

import { defineDomain } from "@govuk-once/flex-domain-sdk";
import { createUnsClient } from "@govuk-once/flex-gateway-uns-client";

import {
  NotificationParamsSchema,
  NotificationSchema,
  NotificationsSchema,
  StatusBodySchema,
} from "./schemas.ts";

const domain = defineDomain({
  name: "uns",
  description:
    "The app user's notification centre, from the Unified Notification Service",
  gateways: { uns: createUnsClient },
  routes: {
    "GET /v1/notifications": {
      call: "uns.getNotifications",
      description: "The notifications sent to the caller",
      responses: { 200: NotificationsSchema, 429: null },
    },
    "GET /v1/notifications/{notificationId}": {
      call: "uns.getNotification",
      description: "One of the notifications sent to the caller",
      params: NotificationParamsSchema,
      responses: { 200: NotificationSchema, 404: null, 429: null },
    },
    // UNS accepts the change and makes it later, so it answers with nothing to read back.
    "PATCH /v1/notifications/{notificationId}/status": {
      call: "uns.updateNotificationStatus",
      description: "Mark one of the caller's notifications read, or unread",
      params: NotificationParamsSchema,
      body: StatusBodySchema,
      responses: { 202: null, 404: null, 429: null },
    },
    "DELETE /v1/notifications/{notificationId}": {
      call: "uns.deleteNotification",
      description: "Delete one of the caller's notifications",
      params: NotificationParamsSchema,
      responses: { 204: null, 404: null, 429: null },
    },
  },
});

export default domain;

declare module "@govuk-once/flex-domain-sdk" {
  interface Register {
    readonly domain: typeof domain;
  }
}
