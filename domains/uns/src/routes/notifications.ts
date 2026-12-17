import type { Handler } from "@govuk-once/flex-domain-sdk";

import { failure, notificationFailure, unreadable } from "../responses.ts";
import { UnsNotificationSchema } from "../schemas.ts";

// The caller's notifications, as their notification centre lists them. UNS keeps them under the
// caller's push ID, which the gateway sets on every call from the caller token, so no call names
// the caller.

export const getNotifications: Handler<"GET /v1/notifications"> = async ({
  gateways: { uns },
  log,
}) => {
  const notifications = await uns.getNotifications();
  if (!notifications.ok) {
    return failure("getNotifications", notifications, log);
  }

  // One notification the app can't read fails the list, as it would fail the app's own decoding.
  const body = UnsNotificationSchema.array().safeParse(notifications.data);
  if (!body.success) return unreadable("getNotifications", log);

  return { status: 200, body: body.data };
};

export const getNotification: Handler<
  "GET /v1/notifications/{notificationId}"
> = async ({ params: { notificationId }, gateways: { uns }, log }) => {
  const notification = await uns.getNotification({ notificationId });
  if (!notification.ok) {
    return notificationFailure("getNotification", notification, log);
  }

  const body = UnsNotificationSchema.safeParse(notification.data);
  if (!body.success) return unreadable("getNotification", log);

  return { status: 200, body: body.data };
};

// UNS accepts the change and makes it later, so it answers with nothing to read back.
export const updateStatus: Handler<
  "PATCH /v1/notifications/{notificationId}/status"
> = async ({
  params: { notificationId },
  body: { Status },
  gateways: { uns },
  log,
}) => {
  const updated = await uns.updateNotificationStatus({
    notificationId,
    payload: { Status },
  });
  if (!updated.ok) {
    return notificationFailure("updateNotificationStatus", updated, log);
  }

  return { status: 202 };
};

export const deleteNotification: Handler<
  "DELETE /v1/notifications/{notificationId}"
> = async ({ params: { notificationId }, gateways: { uns }, log }) => {
  const deleted = await uns.deleteNotification({ notificationId });
  if (!deleted.ok) {
    return notificationFailure("deleteNotification", deleted, log);
  }

  return { status: 204 };
};
