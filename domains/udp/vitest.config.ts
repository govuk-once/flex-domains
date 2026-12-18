import { testTarget } from "@govuk-once/flex-domain-sdk/testing/target";
import { createDomainVitestConfig } from "@repo/vitest-config";

export default createDomainVitestConfig(testTarget());
