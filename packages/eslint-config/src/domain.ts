import { defineConfig } from "eslint/config";

import { base } from "./base.ts";

// A domain reaches an upstream only through its gateway's client, never by a network call of its
// own: the platform gives a domain's function no route out but to its gateways.
const NETWORK_MESSAGE =
  "Domains must not make network calls directly. Call the upstream's gateway.";

// Bare and node:-prefixed specifiers resolve to the same builtin, so ban both spellings.
const NETWORK_BUILTINS = ["http", "https", "http2", "net", "dgram", "tls"];

// Third-party clients a domain might reach for instead. Not exhaustive; review transport
// dependencies separately.
const NETWORK_PACKAGES = ["undici", "axios", "node-fetch"];

const NETWORK_GLOBALS = ["fetch", "WebSocket", "EventSource", "XMLHttpRequest"];

// An api or e2e test also runs against the deployed domain, which a mock, a stub or a fake clock
// of the test's own never reaches: there the test would fail, or pass without testing what it
// says. A test that needs one is a unit test, in a file with any other name.
const DEPLOYED_MESSAGE =
  "This file runs against the deployed domain, which this never reaches. Use the test client's gateways and answers, or move the test to a unit test.";

const TEST_DOUBLES = [
  "mock",
  "doMock",
  "spyOn",
  "stubEnv",
  "stubGlobal",
  "useFakeTimers",
];

export const domain = defineConfig(
  ...base,
  {
    rules: {
      "no-restricted-globals": [
        "error",
        ...NETWORK_GLOBALS.map((name) => ({ name, message: NETWORK_MESSAGE })),
      ],
      "no-restricted-imports": [
        "error",
        {
          paths: [
            ...NETWORK_BUILTINS.flatMap((name) => [name, `node:${name}`]),
            ...NETWORK_PACKAGES,
          ].map((name) => ({ name, message: NETWORK_MESSAGE })),
        },
      ],
    },
  },
  {
    files: ["**/*.api.test.ts", "**/*.e2e.test.ts"],
    rules: {
      "no-restricted-properties": [
        "error",
        ...TEST_DOUBLES.map((property) => ({
          object: "vi",
          property,
          message: DEPLOYED_MESSAGE,
        })),
      ],
    },
  },
);
