import { spawnSync } from "node:child_process";
const steps = [
  ["node_modules/typescript/bin/tsc", "--noEmit"],
  ["scripts/check-layers.mjs"],
  ["--test", "tests/brasil-cart.test.mjs", "tests/brasil-checkout.test.mjs", "tests/brasil-local-orders.test.mjs", "tests/brasil-admin.test.mjs", "tests/brasil-submission.test.mjs", "tests/brasil-intro-source.test.mjs", "tests/brasil-request-policy.test.mjs", "tests/brasil-install.test.mjs"],
  ["node_modules/next/dist/bin/next", "build", "--webpack"],
];
for (const args of steps) {
  const result = spawnSync(process.execPath, args, { stdio: "inherit", env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" } });
  if (result.error || result.status !== 0) process.exit(result.status || 1);
}
