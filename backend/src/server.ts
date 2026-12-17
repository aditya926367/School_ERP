
import "dotenv/config";
import express from "express";
import prisma from "./lib/prisma"; 
import apiRoutes from "./routes";
import cors from "cors";
import cookieParser from "cookie-parser";
import { env } from "./config/env";


const app = express();
const PORT = env.port;

// 1 MB: room for small base64 photos (e.g. teacher photo from the camera).
// School branding uploads (letterhead PDF up to 5 MB, sent as base64) get 8 MB.
const jsonDefault = express.json({ limit: "1mb" });
const jsonBranding = express.json({ limit: "8mb" });
// Bus fuel slips / bills (up to 3 MB, sent as base64) get 5 MB.
const jsonTransport = express.json({ limit: "5mb" });
app.use((req, res, next) =>
  req.path.startsWith("/api/admin/school-profile/branding/")
    ? jsonBranding(req, res, next)
    : req.path.startsWith("/api/accountant/transport/")
      ? jsonTransport(req, res, next)
      : jsonDefault(req, res, next)
);

app.use(cookieParser());

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use("/api", apiRoutes);

// Database connection check
async function startServer() {
  try {
    await prisma.$connect();
    console.log("Database connected successfully!");

    app.listen(PORT, () => {
      console.log(`School ERP backend running on http://localhost:${PORT}`);
    });
  } catch (error) {
    console.error("Database connection failed:", error);
    process.exit(1);
  }
}

startServer();