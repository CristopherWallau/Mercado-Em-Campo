import { spawn } from "node:child_process";
const children = [
  spawn(process.execPath, ["--watch", "server/app.mjs"], { stdio: "inherit" }),
  spawn(
    process.execPath,
    [
      "node_modules/vite/bin/vite.js",
      "--host",
      "127.0.0.1",
      ...process.argv.slice(2),
    ],
    { stdio: "inherit" },
  ),
];
let closing = false;
function close(code = 0) {
  if (closing) return;
  closing = true;
  for (const child of children) child.kill();
  setTimeout(() => process.exit(code), 150).unref();
}
children.forEach((child) => child.on("exit", (code) => close(code ?? 0)));
process.on("SIGINT", () => close());
process.on("SIGTERM", () => close());
