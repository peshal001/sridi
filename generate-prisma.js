const { spawnSync } = require("child_process");
const path = require("path");
const settings = require("./config.js");

const result = spawnSync(
  process.execPath,
  [path.join(__dirname, "node_modules/prisma/build/index.js"), "generate", `--schema=${path.join(__dirname, "prisma/schema.prisma")}`],
  {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: settings.DATABASE_URL },
  },
);

if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
