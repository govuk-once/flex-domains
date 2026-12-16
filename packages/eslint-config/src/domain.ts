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

export const domain = defineConfig(...base, {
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
});
