import express, { type NextFunction, type Request, type Response } from "express";
import { ensureNeonSchema } from "./db.js";
import { ApiError } from "./helpers.js";
import { createAdminCmsRouter } from "./routes-admin-cms.js";
import { createAdminExtendedRouter } from "./routes-admin-extended.js";
import { createAdminResidentsRouter } from "./routes-admin-residents.js";
import { createAdminEmailRouter } from "./routes-admin-email.js";
import { createPublicRouter, serveUploadedBlob } from "./routes-public.js";
import { createResidentPortalRouter } from "./routes-resident.js";

const jsonParser = express.json({ limit: "16mb" });

function isTrustedOrigin(req: Request, origin: string): boolean {
  try {
    const parsed = new URL(origin);
    const reqHost = String(req.headers["x-forwarded-host"] ?? req.headers.host ?? "").toLowerCase();
    const originHost = parsed.host.toLowerCase();
    if (reqHost && originHost === reqHost) return true;

    const reqHostname = reqHost.replace(/:\d+$/, "");
    const originHostname = parsed.hostname.toLowerCase();
    if (
      (originHostname === "localhost" || originHostname === "127.0.0.1") &&
      (reqHostname === "localhost" || reqHostname === "127.0.0.1" || reqHostname === "")
    ) {
      return true;
    }

    const extraOrigins = (process.env.ALLOWED_ORIGINS ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    for (const allowed of extraOrigins) {
      try {
        if (new URL(allowed).origin === parsed.origin) return true;
      } catch {
        // ignore invalid allowed origin
      }
    }
    return false;
  } catch {
    return false;
  }
}

export function createNeonApp() {
  const app = express();
  app.set("trust proxy", 1);

  // Normalize Vercel rewritten path (/api/index?__path=/api/...) back to original Express route
  app.use((req: Request, _res: Response, next: NextFunction) => {
    const qPath = req.query.__path;
    if (typeof qPath === "string" && qPath.startsWith("/")) {
      const urlObj = new URL(req.url, "http://localhost");
      urlObj.searchParams.delete("__path");
      const restQuery = urlObj.searchParams.toString();
      req.url = restQuery ? `${qPath}?${restQuery}` : qPath;
    } else if (req.url.startsWith("/PTRP/api/") || req.url === "/PTRP/api") {
      req.url = req.url.slice(5);
    } else if (req.url.startsWith("/PTRP/uploads/")) {
      req.url = req.url.slice(5);
    }
    next();
  });

  // Safe JSON body parser that also supports runtimes that pre-parse req.body
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.body !== undefined && req.body !== null && typeof req.body === "object") {
      next();
      return;
    }
    jsonParser(req, res, next);
  });

  // Security & CORS headers
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "SAMEORIGIN");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");

    const origin = String(req.headers.origin ?? "");
    if (origin) {
      if (!isTrustedOrigin(req, origin)) {
        if (req.method !== "GET" && req.method !== "HEAD") {
          res.status(403).json({ error: "Cross-origin request rejected." });
          return;
        }
      } else {
        res.setHeader("Access-Control-Allow-Origin", origin);
        res.setHeader("Access-Control-Allow-Credentials", "true");
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Requested-With");
        res.setHeader("Vary", "Origin");
      }
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // Ensure Neon PostgreSQL schema is initialized lazily once per cold start
  app.use(async (req: Request, res: Response, next: NextFunction) => {
    if (req.path === "/api/platform/config.js") {
      next();
      return;
    }
    try {
      await ensureNeonSchema();
      next();
    } catch (err) {
      console.error("Neon schema bootstrap failed:", err);
      res.status(503).json({ error: "Database service temporarily unavailable." });
    }
  });

  // Uploaded binary media served from Neon PostgreSQL mediaBlobs
  app.get("/uploads/:key", serveUploadedBlob);
  app.get("/api/uploads/:key", serveUploadedBlob);

  // API Routes
  app.use("/api/resident-portal", createResidentPortalRouter());
  app.use("/api/admin", createAdminCmsRouter());
  app.use("/api/admin", createAdminExtendedRouter());
  app.use("/api/admin", createAdminResidentsRouter());
  app.use("/api/admin", createAdminEmailRouter());
  app.use("/api", createPublicRouter());

  // API 404 fallback
  app.use("/api", (_req: Request, res: Response) => {
    res.status(404).json({ error: "Endpoint not found." });
  });

  // Centralized Error Handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ApiError) {
      res.status(err.status).json({ error: err.message });
      return;
    }
    const pgCode = (err as { code?: string })?.code;
    if (pgCode === "23505") {
      res.status(409).json({ error: "A record with this unique identifier already exists." });
      return;
    }
    if (pgCode === "23503") {
      res.status(400).json({ error: "Invalid reference to a related record." });
      return;
    }
    if ((err as { type?: string })?.type === "entity.too.large") {
      res.status(413).json({ error: "Request body is too large." });
      return;
    }
    console.error("PTRP Neon API error:", err);
    const devMode = process.env.NODE_ENV === "development";
    const message = devMode && err instanceof Error ? err.message : "An internal server error occurred.";
    res.status(500).json({ error: message });
  });

  return app;
}

const app = createNeonApp();
export default app;
