// The domain's routes. The platform forwards a request with the path after `/app/uns`, so
// `/app/uns/v1/notifications` arrives here as `/v1/notifications`. `flex build` builds the function
// from the default export.

import { defineDomain } from "@govuk-once/flex-domain-sdk";
import { createUnsClient } from "@govuk-once/flex-gateway-uns-client";

import {
  deleteNotification,
  getNotification,
  getNotifications,
  updateStatus,
} from "./routes/notifications.ts";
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
      handler: getNotifications,
      description: "The notifications sent to the caller",
      responses: { 200: NotificationsSchema, 429: null },
    },
    "GET /v1/notifications/{notificationId}": {
      handler: getNotification,
      description: "One of the notifications sent to the caller",
      params: NotificationParamsSchema,
      responses: { 200: NotificationSchema, 404: null, 429: null },
    },
    "PATCH /v1/notifications/{notificationId}/status": {
      handler: updateStatus,
      description: "Mark one of the caller's notifications read, or unread",
      params: NotificationParamsSchema,
      body: StatusBodySchema,
      responses: { 202: null, 404: null, 429: null },
    },
    "DELETE /v1/notifications/{notificationId}": {
      handler: deleteNotification,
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
