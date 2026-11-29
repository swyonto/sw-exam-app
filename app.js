import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { pathToFileURL } from "node:url";
import {
  createAuthMiddleware,
  securityHeaders,
} from "./server/middleware/auth.js";
import { createAdminRouter } from "./server/routes/adminRoutes.js";
import { createAuthRouter } from "./server/routes/authRoutes.js";
import { createExamRouter } from "./server/routes/examRoutes.js";
import { createStore } from "./server/store.js";

/**
 * Create the configured Express application (exported for tests and Azure single-server startup).
 */
export function createApp({
  store,
  sessionSecret,
  isProd = false,
  distDir = path.resolve(import.meta.dirname, "dist"),
}) {
  const app = express();
  const { requireAuth, requireAdmin } = createAuthMiddleware({
    store,
    sessionSecret,
  });

  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));
  app.use(securityHeaders);

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, store: store.mode });
  });

  app.use(
    "/api/auth",
    createAuthRouter({ store, sessionSecret, isProd, requireAuth })
  );
  app.use("/api/exam", createExamRouter({ store, requireAuth }));
  app.use(
    "/api/admin",
    createAdminRouter({ store, requireAuth, requireAdmin })
  );

  // Unknown API routes return JSON 404
  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found" });
  });

  // Never leak stack traces or DB details to the client
  app.use((err, _req, res, _next) => {
    console.error("Unhandled API error:", err?.message || err);
    res.status(500).json({ error: "Internal server error" });
  });

  // Serve built React frontend in single-server mode
  if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get("/{*splat}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  return app;
}

async function startServer() {
  const port = Number(process.env.PORT || 3000);
  const isProd = process.env.NODE_ENV === "production";
  const adminId = process.env.ADMIN_ID || "ADMIN";
  const adminPassword = process.env.ADMIN_PASSWORD || "admin123";

  let sessionSecret = process.env.SESSION_SECRET;
  if (!sessionSecret) {
    if (isProd) {
      console.warn(
        "WARNING: SESSION_SECRET is not set in production; sessions will reset on restart."
      );
    }
    sessionSecret = crypto.randomBytes(32).toString("hex");
  }

  const store = await createStore({
    databaseUrl: process.env.DATABASE_URL || "",
    adminId,
    adminPassword,
  });

  const app = createApp({ store, sessionSecret, isProd });

  app.listen(port, () => {
    console.log(
      `SW Exam server running on http://localhost:${port} (store: ${store.mode})`
    );
  });
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href
) {
  startServer().catch((err) => {
    console.error("Failed to start server:", err?.message || err);
    process.exit(1);
  });
}
