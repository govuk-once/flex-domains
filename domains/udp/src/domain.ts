// The domain's routes. The platform forwards a request with the path after `/app/udp`, so
// `/app/udp/v1/users/me` arrives here as `/v1/users/me`. `flex build` builds the function from the
// default export.

import { defineDomain } from "@govuk-once/flex-domain-sdk";
import { createUdpClient } from "@govuk-once/flex-gateway-udp-client";

import { updateNotifications } from "./routes/notifications.ts";
import { getUser } from "./routes/user.ts";
import {
  NotificationsBodySchema,
  NotificationsSchema,
  UserSchema,
} from "./schemas.ts";

const domain = defineDomain({
  name: "udp",
  description: "The app user's record in the User Data Platform",
  gateways: { udp: createUdpClient },
  routes: {
    "GET /v1/users/me": {
      handler: getUser,
      description:
        "The caller's notification preferences, creating their record in UDP on their first visit",
      responses: { 200: UserSchema },
    },
    "PATCH /v1/users/me/notifications": {
      handler: updateNotifications,
      description: "Set whether the caller agrees to receive notifications",
      body: NotificationsBodySchema,
      responses: { 200: NotificationsSchema },
    },
  },
});

export default domain;

declare module "@govuk-once/flex-domain-sdk" {
  interface Register {
    readonly domain: typeof domain;
  }
}
