import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing");
}
const url = new URL(databaseUrl);
// Pool sizing. Defaults keep the previous limits (max 10, idle 30 s);
// each value can be tuned per environment without a code change.
// Total connections at most = number of app instances x max.
function poolInt(
  name: string,
  fallback: number,
  min: number,
  max: number
): number {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(
      `${name} must be an integer between ${min} and ${max}`
    );
  }
  return parsed;
}
const poolMax = poolInt("DB_POOL_MAX", 10, 1, 50);
const poolSettings = {
  max: poolMax,
  min: Math.min(poolInt("DB_POOL_MIN", 2, 0, 50), poolMax),
  idleTimeoutMillis: poolInt(
    "DB_POOL_IDLE_TIMEOUT_MS",
    30000,
    1000,
    3600000
  ),
};
const isAwsRds =
  url.hostname.endsWith(".rds.amazonaws.com");
const adapter = new PrismaPg(
  {
    host: url.hostname,
    port: Number(url.port || "5432"),
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(
      url.pathname.slice(1)
    ),
    ssl: isAwsRds
      ? {
          ca: readFileSync(
            resolve(
              process.cwd(),
              "certs/rds-global-bundle.pem"
            ),
            "utf8"
          ),
          rejectUnauthorized: true,
        }
      : false,
    connectionTimeoutMillis: 60000,
    idleTimeoutMillis: poolSettings.idleTimeoutMillis,
    max: poolSettings.max,
    // Connections kept open while idle. Opening a new TLS connection to
    // RDS was measured at about 1.6 s, so a small warm floor avoids that
    // cost on the first requests after a quiet period. Connections above
    // this floor still close after idleTimeoutMillis. Set DB_POOL_MIN=0
    // to restore the previous behaviour.
    min: poolSettings.min,
    keepAlive: true,
  },
  {
    schema:
      url.searchParams.get("schema") ||
      "school_erp",
  }
);
// Interactive transaction limits. Prisma's defaults (wait 2 s for a
// connection, 5 s for the whole transaction) are too tight against a remote
// database: a bill generation or fee change request runs ~8 round trips and
// was measured at 5.5-5.7 s, so Prisma aborted it (P2028) and the API
// answered 500. Each value can be tuned per environment.
const transactionOptions = {
  maxWait: poolInt("DB_TX_MAX_WAIT_MS", 10000, 1000, 120000),
  timeout: poolInt("DB_TX_TIMEOUT_MS", 30000, 5000, 300000),
};
const prisma = new PrismaClient({
  adapter,
  transactionOptions,
});
export default prisma;