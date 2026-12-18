import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { describe, expect, it } from "vitest";

import domain from "../src/domain.ts";

// Against the deployed domain only, through UNS's deployed gateway to UNS itself. Each run's caller
// is a new test user, whom UNS has sent nothing, and the domain can't make UNS send them a
// notification. So these check that UNS and the domain agree on a caller with none: UNS holds
// a notification for the user it was sent to, and answers anyone else as if it held none.
const client = await createTestClient(domain, { gateways: "deployed" });

const NOT_THEIRS = "/v1/notifications/e2e-not-the-callers";

describe("a caller UNS has sent no notification", () => {
  it("has an empty notification centre", async () => {
    const response = await client.get("/v1/notifications");

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
  });

  it("is answered 404 for a notification UNS doesn't hold for them", async () => {
    expect((await client.get(NOT_THEIRS)).status).toBe(404);
  });

  it.each(["READ", "MARKED_AS_UNREAD"])(
    "is answered 404 marking a notification UNS doesn't hold for them %s",
    async (Status) => {
      const response = await client.patch(`${NOT_THEIRS}/status`, { Status });

      expect(response.status).toBe(404);
    },
  );

  it("is answered 404 deleting a notification UNS doesn't hold for them", async () => {
    expect((await client.delete(NOT_THEIRS)).status).toBe(404);
  });
});
