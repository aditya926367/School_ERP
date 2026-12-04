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
    idleTimeoutMillis: 30000,
    max: 10,
    keepAlive: true,
  },
  {
    schema:
      url.searchParams.get("schema") ||
      "school_erp",
  }
);
const prisma = new PrismaClient({
  adapter,
});
export default prisma;