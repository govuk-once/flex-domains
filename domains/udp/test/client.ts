// The test client every `.api.test.ts` file sends through: in process, with UDP's gateway
// answered by its mock from the gateway's fixtures, or, in a pipeline's test step, through the
// Frontdoor to the deployed domain as new test users.

import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { createMockUdpClient } from "@govuk-once/flex-gateway-udp-client/mock";

import domain from "../src/domain.ts";

export const testClient = (callers?: readonly string[]) =>
  createTestClient(domain, {
    gateways: { udp: createMockUdpClient },
    ...(callers === undefined ? {} : { callers }),
  });
