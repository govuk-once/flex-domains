import { appendFileSync } from "node:fs";

import { main } from "./run.ts";

process.exitCode = main({
  args: process.argv.slice(2),
  cwd: process.cwd(),
  env: process.env,
  print: (text) => {
    console.log(text);
  },
  appendFile: appendFileSync,
});
