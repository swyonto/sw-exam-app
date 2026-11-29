import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import express from "express";
import { pathToFileURL } from "node:url";
import {
  createAuthMiddleware,
  createSecurityHeaders,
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
  app.use(createSecurityHeaders(isProd));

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

const INSECURE_DEFAULTS = new Set([
  "change-this-to-a-long-random-secret-string",
  "admin123",
]);

/**
 * Resolve startup secrets and fail closed if production runs with missing/default credentials.
 */
export function resolveRuntimeConfig(env = process.env) {
  const isProd = env.NODE_ENV === "production";
  const adminId = env.ADMIN_ID || "ADMIN";
  const rawAdminPass = env.ADMIN_PASSWORD || "";
  const rawSecret = env.SESSION_SECRET || "";

  if (isProd) {
    if (!rawSecret || rawSecret.length < 16 || INSECURE_DEFAULTS.has(rawSecret)) {
      throw new Error(
        "SESSION_SECRET must be a strong secret (>=16 chars) in production."
      );
    }
    if (!rawAdminPass || INSECURE_DEFAULTS.has(rawAdminPass)) {
      throw new Error(
        "ADMIN_PASSWORD must be explicitly configured (not default) in production."
      );
    }
  }

  return {
    port: Number(env.PORT || 3000),
    isProd,
    adminId,
    adminPassword: rawAdminPass || "admin123",
    sessionSecret: rawSecret || crypto.randomBytes(32).toString("hex"),
    databaseUrl: env.DATABASE_URL || "",
  };
}

async function startServer() {
  const cfg = resolveRuntimeConfig(process.env);

  const store = await createStore({
    databaseUrl: cfg.databaseUrl,
    adminId: cfg.adminId,
    adminPassword: cfg.adminPassword,
  });

  const app = createApp({
    store,
    sessionSecret: cfg.sessionSecret,
    isProd: cfg.isProd,
  });

  app.listen(cfg.port, () => {
    console.log(
      `SW Exam server running on http://localhost:${cfg.port} (store: ${store.mode})`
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
