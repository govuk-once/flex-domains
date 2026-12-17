// The test client every `.api.test.ts` file sends through: in process, with UNS's gateway
// answered by its mock from the gateway's fixtures, or, in a pipeline's test step, through the
// Frontdoor to the deployed domain as new test users.

import { createTestClient } from "@govuk-once/flex-domain-sdk/testing";
import { createMockUnsClient } from "@govuk-once/flex-gateway-uns-client/mock";

import domain from "../src/domain.ts";

export const testClient = () =>
  createTestClient(domain, { gateways: { uns: createMockUnsClient } });
