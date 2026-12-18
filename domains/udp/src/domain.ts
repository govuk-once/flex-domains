// The domain's routes. The platform forwards a request with the path after `/app/udp`, so
// `/app/udp/v1/users/me` arrives here as `/v1/users/me`. `flex build` builds the function from the
// default export.

import { defineDomain } from "@govuk-once/flex-domain-sdk";
import { createUdpClient } from "@govuk-once/flex-gateway-udp-client";

import { getUser } from "./routes/user.ts";
import {
  NotificationsBodySchema,
  UdpNotificationsSchema,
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
    // A call route: the gateway sets whose preferences they are, and the push ID written with
    // them, from the caller token. Preferences UDP answers with that the app can't read, without
    // a push ID or with a consent it doesn't know, are UDP's fault, and answered with a 502, as is
    // every refusal but a timeout's 504 and an unavailable upstream's 503. UDP's 409, for a write
    // older than the one it holds, arrives as `UPSTREAM_REJECTED` with the rest.
    "PATCH /v1/users/me/notifications": {
      call: "udp.updateNotificationPreferences",
      description: "Set whether the caller agrees to receive notifications",
      body: NotificationsBodySchema,
      responses: { 200: UdpNotificationsSchema },
    },
  },
});

export default domain;

declare module "@govuk-once/flex-domain-sdk" {
  interface Register {
    readonly domain: typeof domain;
  }
}
