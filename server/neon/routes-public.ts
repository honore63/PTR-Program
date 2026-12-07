import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Router, type Request, type Response } from "express";
import { query, queryOne } from "./db.js";
import {
  ApiError,
  asyncHandler,
  clearSessionCookies,
  clientIp,
  cmsUrlIsValid,
  computeIpHash,
  createNotification,
  currentUser,
  generateFormReference,
  inputString,
  isAdminRole,
  isEditorOrAdminRole,
  isPublicWebsiteSetting,
  isValidEmail,
  linkFormAttachments,
  loadSubmissionAttachments,
  notifyAdmins,
  parseJsonSafe,
  queryLimit,
  registerResidentApplication,
  requireApprovedResident,
  sanitizePublicResident,
  saveBase64Blob,
  setSessionCookie,
  signSessionToken,
  userPortalSummary,
} from "./helpers.js";

const PUBLIC_NAV_FALLBACK = [
  { id: 1, label: "Home", href: "/", parentId: null, sortOrder: 1 },
  { id: 2, label: "About", href: "/about", parentId: null, sortOrder: 2 },
  { id: 3, label: "Model Schools", href: "/network", parentId: null, sortOrder: 3 },
  { id: 4, label: "Impact", href: "/impact", parentId: null, sortOrder: 4 },
  { id: 5, label: "News & Activities", href: "/news", parentId: null, sortOrder: 5 },
  { id: 6, label: "Gallery", href: "/gallery", parentId: null, sortOrder: 6 },
  { id: 7, label: "Alumni", href: "/alumni", parentId: null, sortOrder: 7 },
  { id: 8, label: "Resident Teachers", href: "/residents", parentId: null, sortOrder: 8 },
  { id: 9, label: "Program Team", href: "/team", parentId: null, sortOrder: 9 },
  { id: 10, label: "Resources", href: "/resources", parentId: null, sortOrder: 10 },
  { id: 11, label: "Partners", href: "/partners", parentId: null, sortOrder: 11 },
  { id: 12, label: "Join & Contact", href: "/contact", parentId: null, sortOrder: 12 },
];

export const serveUploadedBlob = asyncHandler(async (req: Request, res: Response) => {
  const key = decodeURIComponent(String(req.params.key ?? "").trim());
  if (!key || key.includes("/") || key.includes("\\") || key.includes("..")) {
    res.status(404).json({ error: "File not found." });
    return;
  }
  const blob = await queryOne<{ mimeType: string; data: Buffer }>(
    `SELECT "mimeType", data FROM "mediaBlobs" WHERE "storageKey" = $1 LIMIT 1`,
    [key],
  );
  if (!blob) {
    res.status(404).json({ error: "Uploaded file not found." });
    return;
  }
  res.setHeader("Content-Type", blob.mimeType || "application/octet-stream");
  res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.status(200).send(blob.data);
});

export function createPublicRouter(): Router {
  const router = Router();

  // Health check
  router.get(
    "/health",
    asyncHandler(async (_req, res) => {
      try {
        await queryOne("SELECT 1 AS ok");
        res.status(200).json({
          status: "ok",
          ok: true,
          database: "connected",
          provider: "neon-postgresql",
          timestamp: new Date().toISOString(),
        });
      } catch (err) {
        console.error("PTRP health check DB error:", err);
        res.status(503).json({
          status: "degraded",
          ok: false,
          database: "disconnected",
          message: "Database service unavailable.",
        });
      }
    }),
  );

  // Runtime platform config JS
  router.get("/platform/config.js", (_req, res) => {
    const publicCfg = {
      apiBaseUrl: "/api/",
      appName: "PTR Alumni Network",
      version: "1.0.0",
    };
    res.setHeader("Content-Type", "application/javascript; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.send(`window.__PTRP_CONFIG__=${JSON.stringify(publicCfg)};window.__MANUS_CONFIG__=window.__PTRP_CONFIG__;`);
  });

  // Contact Messages (persisted to DB)
  router.post(
    "/contact-messages",
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const honeypot = inputString(data, "website", 500);
      if (honeypot) {
        throw new ApiError(400, "The message could not be submitted. Please review the form and try again.");
      }
      const submissionKey = (inputString(data, "submissionKey", 36, true) ?? "").toLowerCase();
      if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(submissionKey)) {
        throw new ApiError(400, "Invalid submission identifier.");
      }
      const senderName = inputString(data, "name", 255, true)!;
      const senderEmail = inputString(data, "email", 320, true)!.toLowerCase();
      const subject = inputString(data, "subject", 200, true)!;
      const messageText = inputString(data, "message", 10000, true)!;
      if (!isValidEmail(senderEmail)) {
        throw new ApiError(400, "Please enter a valid email address.");
      }

      const existing = await queryOne<{ id: number; deliveryStatus: string }>(
        `SELECT id, "deliveryStatus" FROM "contactMessages" WHERE "submissionKey" = $1 LIMIT 1`,
        [submissionKey],
      );
      if (existing) {
        res.status(200).json({
          id: Number(existing.id),
          deliveryStatus: existing.deliveryStatus,
          message: "This message is already saved for the PTRP administrators.",
        });
        return;
      }

      const ipHash = computeIpHash(req);
      const rl = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM "contactMessages" WHERE "ipHash" = $1 AND "createdAt" >= NOW() - INTERVAL '1 hour'`,
        [ipHash],
      );
      if (Number(rl?.cnt ?? 0) >= 5) {
        throw new ApiError(429, "Too many messages were submitted from this connection. Please try again later.");
      }

      const inserted = await queryOne<{ id: number }>(
        `INSERT INTO "contactMessages" ("submissionKey", "senderName", "senderEmail", subject, message, "ipHash", "deliveryStatus", "workflowStatus")
         VALUES ($1, $2, $3, $4, $5, $6, 'pending', 'new')
         RETURNING id`,
        [submissionKey, senderName, senderEmail, subject, messageText, ipHash],
      );
      const messageId = Number(inserted!.id);
      await notifyAdmins(
        "contact_message",
        "New contact inquiry",
        `${senderName} (${senderEmail}) sent: "${subject}".`,
        "/admin",
      );

      res.status(201).json({
        id: messageId,
        deliveryStatus: "pending",
        message: "Your message was received and saved for the PTRP administrators.",
      });
    }),
  );

  // =========================================================================
  // Authentication
  // =========================================================================
  router.get(
    "/auth/me",
    asyncHandler(async (req, res) => {
      const me = await currentUser(req, false);
      if (!me) {
        res.json(null);
        return;
      }
      const residentProfile = await userPortalSummary(me);
      res.json({ ...me, residentProfile });
    }),
  );

  router.post(
    "/auth/login",
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      let identifier: string | null = null;
      for (const field of ["identifier", "username", "email"]) {
        const candidate = inputString(data, field, 320);
        if (candidate) {
          identifier = candidate.toLowerCase();
          break;
        }
      }
      const password = String(data.password ?? "");
      if (!identifier) throw new ApiError(400, "Please enter your email address or username.");
      if (!password) throw new ApiError(400, "Please enter your password.");

      let user = await queryOne<Record<string, unknown>>(
        `SELECT * FROM users
         WHERE LOWER(email) = $1 OR LOWER(username) = $1
         ORDER BY (CASE WHEN LOWER(email) = $1 THEN 0 ELSE 1 END) ASC
         LIMIT 1`,
        [identifier],
      );
      if (!user) {
        user = await queryOne<Record<string, unknown>>(
          "SELECT * FROM users WHERE LOWER(name) = $1 LIMIT 1",
          [identifier],
        );
      }

      const hash = String(user?.passwordHash ?? "");
      const valid = user && hash ? await bcrypt.compare(password, hash) : false;
      if (!valid || !user) {
        await new Promise((r) => setTimeout(r, 250 + Math.floor(Math.random() * 200)));
        throw new ApiError(401, "Incorrect email/username or password. Please check your details and try again.");
      }

      if (String(user.account_status ?? "active") !== "active") {
        const rtRow = await queryOne<Record<string, unknown>>(
          `SELECT status, "rejectionReason", "infoRequestNote" FROM resident_teachers
           WHERE "userId" = $1 OR LOWER(email) = LOWER($2) LIMIT 1`,
          [Number(user.id), String(user.email ?? "")],
        );
        if (rtRow) {
          const rtStatus = String(rtRow.status ?? "");
          if (rtStatus === "pending") {
            throw new ApiError(
              403,
              "Your resident registration is pending administrator approval. Your Residents Portal login will activate once approved.",
            );
          }
          if (rtStatus === "under_review") {
            const note = rtRow.infoRequestNote ? ` Note: ${String(rtRow.infoRequestNote)}` : "";
            throw new ApiError(403, `Your resident registration is currently under administrator review.${note}`);
          }
          if (rtStatus === "rejected") {
            const reason = rtRow.rejectionReason ? ` Reason: ${String(rtRow.rejectionReason)}` : "";
            throw new ApiError(403, `Your resident application was rejected.${reason}`);
          }
          if (rtStatus === "suspended") {
            throw new ApiError(403, "Your Residents Portal account has been suspended. Please contact a network administrator.");
          }
        }
        throw new ApiError(403, "This account is inactive. Please contact a network administrator.");
      }

      await query('UPDATE users SET "lastSignedIn" = NOW() WHERE id = $1', [Number(user.id)]);
      const token = await signSessionToken({
        id: Number(user.id),
        email: String(user.email ?? ""),
        role: String(user.role ?? "user"),
        name: String(user.name ?? ""),
      });
      setSessionCookie(req, res, token);

      const residentProfile = await userPortalSummary({
        id: Number(user.id),
        email: String(user.email ?? ""),
      });
      res.json({
        id: Number(user.id),
        name: user.name,
        username: user.username ?? null,
        email: user.email,
        role: user.role,
        account_status: user.account_status ?? "active",
        account_type: user.account_type ?? "public",
        residentProfile,
        lastSignedIn: new Date().toISOString(),
      });
    }),
  );

  router.post(
    "/auth/register",
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const name = inputString(data, "name", 255, true)!;
      const email = inputString(data, "email", 320, true)!.toLowerCase();
      if (!isValidEmail(email)) throw new ApiError(400, "Please provide a valid email address.");
      const password = String(data.password ?? "");
      if (password.length < 8) throw new ApiError(400, "Password must be at least 8 characters long.");

      const existing = await queryOne<{ id: number }>(
        "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
        [email],
      );
      if (existing) {
        throw new ApiError(409, "An account with this email is already registered. Please log in.");
      }

      const hash = await bcrypt.hash(password, 12);
      const newUser = await queryOne<Record<string, unknown>>(
        `INSERT INTO users (name, email, "passwordHash", role, "loginMethod", "lastSignedIn")
         VALUES ($1, $2, $3, 'user', 'local', NOW())
         RETURNING id, name, email, role, "lastSignedIn"`,
        [name, email, hash],
      );

      const token = await signSessionToken({
        id: Number(newUser!.id),
        email: String(newUser!.email ?? ""),
        role: "user",
        name,
      });
      setSessionCookie(req, res, token);
      res.status(201).json(newUser);
    }),
  );

  router.post("/auth/logout", (req, res) => {
    clearSessionCookies(req, res);
    res.json({ success: true });
  });

  router.post("/auth/forgot-password", () => {
    throw new ApiError(503, "Password recovery is not configured. Please contact a network administrator.");
  });

  router.post("/auth/reset-password", () => {
    throw new ApiError(503, "Password recovery is not configured. Please contact a network administrator.");
  });

  router.post(
    "/auth/change-password",
    asyncHandler(async (req, res) => {
      const user = (await currentUser(req, true))!;
      const data = (req.body ?? {}) as Record<string, unknown>;
      const currentPassword = String(data.currentPassword ?? "");
      const newPassword = String(data.newPassword ?? "");
      if (newPassword.length < 8) {
        throw new ApiError(400, "New password must be at least 8 characters.");
      }
      const row = await queryOne<{ passwordHash: string | null }>(
        `SELECT "passwordHash" FROM users WHERE id = $1 LIMIT 1`,
        [user.id],
      );
      const valid = row?.passwordHash ? await bcrypt.compare(currentPassword, row.passwordHash) : false;
      if (!valid) {
        throw new ApiError(400, "Current password is incorrect.");
      }
      const nextHash = await bcrypt.hash(newPassword, 12);
      await query(`UPDATE users SET "passwordHash" = $1, "updatedAt" = NOW() WHERE id = $2`, [
        nextHash,
        user.id,
      ]);
      res.json({ success: true, message: "Password changed successfully." });
    }),
  );

  // =========================================================================
  // Public Content Endpoints
  // =========================================================================
  router.get(
    "/content/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug ?? "");
      if (!/^[a-zA-Z0-9_-]{1,120}$/.test(slug)) {
        res.json(null);
        return;
      }
      const row = await queryOne(
        `SELECT id, slug, title, summary, body, status, "updatedBy", "createdAt", "updatedAt"
         FROM "siteContent" WHERE slug = $1 AND status = 'published' LIMIT 1`,
        [slug],
      );
      res.json(row);
    }),
  );

  router.get(
    "/content",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT id, slug, title, summary, body, status, "createdAt", "updatedAt"
         FROM "siteContent" WHERE status = 'published' ORDER BY "updatedAt" DESC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/settings",
    asyncHandler(async (_req, res) => {
      const settings: Record<string, string> = {
        siteName: "PTR Alumni Network",
        tagline: "Inspire, Educate and Empower.",
        primaryColor: "#0b2347",
        accentColor: "#0098d9",
      };
      try {
        const rows = await query<{ settingKey: string; settingValue: string }>(
          `SELECT "settingKey", "settingValue" FROM "websiteSettings"`,
        );
        for (const r of rows) {
          if (isPublicWebsiteSetting(r.settingKey)) {
            settings[r.settingKey] = r.settingValue;
          }
        }
      } catch (err) {
        console.error("Settings query error:", err);
      }
      res.json(settings);
    }),
  );

  router.get(
    "/navigation",
    asyncHandler(async (_req, res) => {
      try {
        const rows = await query(
          `SELECT id, label, href, "parentId", "sortOrder"
           FROM "navigationItems"
           WHERE status = 'published' AND "isVisible" = 1
           ORDER BY "sortOrder" ASC, id ASC`,
        );
        if (rows.length > 0) {
          res.json(rows);
          return;
        }
      } catch (err) {
        console.error("Navigation query error:", err);
      }
      res.json(PUBLIC_NAV_FALLBACK);
    }),
  );

  router.get(
    "/banners/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug ?? "");
      if (!/^[a-zA-Z0-9_-]{1,80}$/.test(slug)) {
        res.json(null);
        return;
      }
      const banner = await queryOne<Record<string, unknown>>(
        `SELECT slug, eyebrow, title, description, "imageUrl", "imageAlt", "imagePosition", "isVisible"
         FROM "pageBanners" WHERE slug = $1 LIMIT 1`,
        [slug],
      );
      const slides = await query(
        `SELECT id, "pageSlug", "imageUrl", title, caption, "altText", "imagePosition", "sortOrder", "isEnabled"
         FROM "pageSlides" WHERE "pageSlug" = $1 AND "isEnabled" = 1
         ORDER BY "sortOrder" ASC, id ASC`,
        [slug],
      );
      const appearance = await queryOne<Record<string, unknown>>(
        `SELECT slug, "transitionEffect", "intervalMs", "overlayOpacity", "glassBlurPx", "themePreset"
         FROM "pageAppearance" WHERE slug = $1 LIMIT 1`,
        [slug],
      );
      if (!banner && slides.length === 0 && !appearance) {
        res.json(null);
        return;
      }
      res.json({
        ...(banner ?? {
          slug,
          eyebrow: "",
          title: "",
          description: "",
          imageUrl: "",
          imageAlt: "",
          imagePosition: "center",
          isVisible: 1,
        }),
        slides,
        appearance: appearance
          ? {
              transitionEffect: appearance.transitionEffect,
              intervalMs: Number(appearance.intervalMs),
              overlayOpacity: Number(appearance.overlayOpacity),
              glassBlurPx: Number(appearance.glassBlurPx),
              themePreset: appearance.themePreset,
            }
          : null,
      });
    }),
  );

  router.get(
    "/schools",
    asyncHandler(async (_req, res) => {
      const rows = await query<Record<string, unknown>>(
        `SELECT * FROM schools WHERE status = 'published' ORDER BY name ASC`,
      );
      res.json(
        rows.map((r) => ({
          ...r,
          galleryImages: parseJsonSafe<string[]>(r.galleryImagesJson, []),
        })),
      );
    }),
  );

  router.get(
    "/teachers",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT t.*, s.name AS "schoolName"
         FROM teachers t LEFT JOIN schools s ON s.id = t."schoolId"
         WHERE t.status = 'approved'
         ORDER BY t."fullName" ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/alumni",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM (
           SELECT a.id, a."fullName", a.email, a.phone, a."graduationYear", a."schoolId", a.bio, a.status, a."createdAt", a."updatedAt",
                  s.name AS "schoolName", a.position, a."photoUrl"
           FROM alumni a
           LEFT JOIN schools s ON s.id = a."schoolId"
           WHERE a.status = 'approved'
           UNION ALL
           SELECT rt.id, rt."fullName", rt.email, rt.phone, NULL::integer AS "graduationYear", s.id AS "schoolId", rt.bio, 'approved' AS status, rt."createdAt", rt."updatedAt",
                  s.name AS "schoolName", rt.position, rt."photoUrl"
           FROM resident_teachers rt
           LEFT JOIN schools s ON LOWER(s.name) = LOWER(rt."modelSchool")
           WHERE rt.status = 'published' AND rt."isAlumni" = 1
         ) combined
         ORDER BY "fullName" ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/news",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM "newsArticles" WHERE status = 'published' ORDER BY COALESCE("publishedAt", "createdAt") DESC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/news/:slug",
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug ?? "");
      if (!/^[a-zA-Z0-9_-]{1,120}$/.test(slug)) {
        res.json(null);
        return;
      }
      const row = await queryOne(
        `SELECT * FROM "newsArticles" WHERE slug = $1 AND status = 'published' LIMIT 1`,
        [slug],
      );
      res.json(row);
    }),
  );

  router.get(
    "/gallery",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM "galleryItems" WHERE status = 'approved' ORDER BY "displayOrder" ASC, "createdAt" DESC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/gallery-albums",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT ga.*,
                (SELECT COUNT(*)::int FROM "galleryItems" gi WHERE gi."albumSlug" = ga.slug AND gi.status = 'approved') AS "photoCount"
         FROM "galleryAlbums" ga
         WHERE ga.status = 'published'
         ORDER BY ga."displayOrder" ASC, ga.id ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/best-practices",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM "bestPractices" WHERE status = 'published' ORDER BY "updatedAt" DESC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/coordinators",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT *, 'coordinator' AS role FROM coordinators
         WHERE status = 'published' AND "isVisible" = 1
         ORDER BY "displayOrder" ASC, "fullName" ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/mentors",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT *, 'mentor' AS role FROM mentors
         WHERE status = 'published' AND "isVisible" = 1
         ORDER BY "displayOrder" ASC, "fullName" ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/partners",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM partners WHERE status = 'published' ORDER BY "displayOrder" ASC, name ASC`,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/resources",
    asyncHandler(async (req, res) => {
      const user = await currentUser(req, false);
      let allowResidentsOnly = false;
      if (user) {
        if (isEditorOrAdminRole(user.role)) {
          allowResidentsOnly = true;
        } else {
          const rp = await userPortalSummary(user);
          if (rp && (rp.status === "approved" || rp.status === "published")) {
            allowResidentsOnly = true;
          }
        }
      }
      const sql = allowResidentsOnly
        ? `SELECT * FROM resources WHERE status = 'published' ORDER BY "displayOrder" ASC, title ASC`
        : `SELECT * FROM resources WHERE status = 'published' AND "accessLevel" = 'public' ORDER BY "displayOrder" ASC, title ASC`;
      res.json(await query(sql));
    }),
  );

  router.post(
    "/resources/:id/download",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (Number.isInteger(id) && id > 0) {
        await query(
          `UPDATE resources SET "downloadCount" = "downloadCount" + 1 WHERE id = $1 AND status = 'published'`,
          [id],
        );
      }
      res.json({ success: true });
    }),
  );

  router.get(
    "/impact",
    asyncHandler(async (_req, res) => {
      const rows = await query(
        `SELECT * FROM "impactRecords" WHERE status = 'published' ORDER BY "displayOrder" ASC, id ASC`,
      );
      res.json(rows);
    }),
  );

  router.post(
    "/analytics/page-views",
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const pagePath = inputString(data, "path", 255, true)!;
      const referrer = inputString(data, "referrer", 500);
      await query("INSERT INTO page_views (path, referrer) VALUES ($1, $2)", [pagePath, referrer]);
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Interactive A4 Forms
  // =========================================================================
  router.post(
    "/forms/upload",
    asyncHandler(async (req, res) => {
      const user = await currentUser(req, false);
      const ipHash = computeIpHash(req);
      if (!user || !isEditorOrAdminRole(user.role)) {
        const rl = await queryOne<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM "formAttachments" WHERE "ipHash" = $1 AND "createdAt" >= NOW() - INTERVAL '1 hour'`,
          [ipHash],
        );
        if (Number(rl?.cnt ?? 0) >= 30) {
          throw new ApiError(429, "Too many uploads from this connection. Please try again later.");
        }
      }
      const data = (req.body ?? {}) as Record<string, unknown>;
      const filename = inputString(data, "filename", 255, true)!;
      const mimeType = inputString(data, "mimeType", 120, true)!;
      const formType = inputString(data, "formType", 64, true)!;
      const fieldName = inputString(data, "fieldName", 100, true)!;
      const base64 = inputString(data, "base64", 14_000_000, true)!;

      const saved = await saveBase64Blob({
        prefix: "a4_",
        filename,
        mimeType,
        size: Number(data.size ?? -1),
        base64,
        allowedMimes: [
          "image/png",
          "image/jpeg",
          "image/webp",
          "image/gif",
          "video/mp4",
          "video/webm",
          "video/quicktime",
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "text/plain",
        ],
      });

      const inserted = await queryOne<{ id: number }>(
        `INSERT INTO "formAttachments" ("submissionId", "formType", "fieldName", "originalFilename", "storageKey", url, "mimeType", size, "uploadedBy", "ipHash")
         VALUES (NULL, $1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING id`,
        [
          formType,
          fieldName,
          saved.originalFilename,
          saved.storageKey,
          saved.url,
          saved.mimeType,
          saved.size,
          user?.id ?? null,
          ipHash,
        ],
      );

      res.status(201).json({
        id: Number(inserted!.id),
        formType,
        fieldName,
        originalFilename: saved.originalFilename,
        url: saved.url,
        mimeType: saved.mimeType,
        size: saved.size,
      });
    }),
  );

  router.post(
    "/forms/drafts",
    asyncHandler(async (req, res) => {
      const user = await currentUser(req, false);
      const ipHash = computeIpHash(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const formType = inputString(data, "formType", 64, true)!;
      const formTitle = inputString(data, "formTitle", 255, true)!;
      const submitterName = inputString(data, "submitterName", 255);
      const submitterEmail = inputString(data, "submitterEmail", 320);
      if (submitterEmail && !isValidEmail(submitterEmail)) {
        throw new ApiError(400, "Please enter a valid email address.");
      }
      const signatureUrl = inputString(data, "signatureUrl", 700);
      if (signatureUrl && !cmsUrlIsValid(signatureUrl)) {
        throw new ApiError(400, "Invalid signature reference.");
      }
      const payload = data.payload ?? {};
      if (typeof payload !== "object" || payload === null || Array.isArray(payload)) {
        throw new ApiError(400, "Invalid form payload.");
      }
      const sanitizedPayload = { ...(payload as Record<string, unknown>) };
      delete sanitizedPayload.password;
      delete sanitizedPayload.confirmPassword;
      const payloadJson = JSON.stringify(sanitizedPayload);
      if (payloadJson.length > 5_000_000) {
        throw new ApiError(400, "Form draft payload exceeds limit.");
      }
      const attachmentIds = Array.isArray(data.attachmentIds) ? data.attachmentIds : [];
      const referenceNumber = inputString(data, "referenceNumber", 40);
      const editToken = inputString(data, "editToken", 128);

      if (referenceNumber) {
        const existing = await queryOne<Record<string, unknown>>(
          `SELECT * FROM "formSubmissions" WHERE "referenceNumber" = $1 LIMIT 1`,
          [referenceNumber],
        );
        if (existing) {
          const editHash = editToken ? crypto.createHash("sha256").update(editToken).digest("hex") : "";
          const isOwner =
            (user && Number(existing.userId) === user.id) ||
            (user && isAdminRole(user.role)) ||
            (editHash !== "" && existing.editTokenHash === editHash);
          if (!isOwner) throw new ApiError(403, "You do not have permission to update this draft.");
          if (existing.status !== "draft") throw new ApiError(409, "Only saved drafts can be edited.");

          await query(
            `UPDATE "formSubmissions"
             SET "formTitle" = $1, "submitterName" = $2, "submitterEmail" = $3, "payloadJson" = $4, "signatureUrl" = $5,
                 "userId" = COALESCE("userId", $6), "updatedAt" = NOW()
             WHERE id = $7`,
            [formTitle, submitterName, submitterEmail, payloadJson, signatureUrl, user?.id ?? null, Number(existing.id)],
          );
          await linkFormAttachments(Number(existing.id), attachmentIds, ipHash, user?.id ?? null);
          const updated = await queryOne<Record<string, unknown>>(
            `SELECT id, "referenceNumber", "formType", "formTitle", "submitterName", "submitterEmail", status, "signatureUrl", "submittedAt", "updatedAt"
             FROM "formSubmissions" WHERE id = $1`,
            [Number(existing.id)],
          );
          res.json({ ...updated, attachments: await loadSubmissionAttachments(Number(existing.id)) });
          return;
        }
      }

      const newRef = generateFormReference(formType);
      const newEditToken = crypto.randomBytes(16).toString("hex");
      const editTokenHash = crypto.createHash("sha256").update(newEditToken).digest("hex");

      const inserted = await queryOne<Record<string, unknown>>(
        `INSERT INTO "formSubmissions"
         ("referenceNumber", "editTokenHash", "formType", "formTitle", "userId", "submitterName", "submitterEmail", status, "payloadJson", "signatureUrl", "ipHash")
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'draft', $8, $9, $10)
         RETURNING id, "referenceNumber", "formType", "formTitle", "submitterName", "submitterEmail", status, "signatureUrl", "submittedAt", "updatedAt"`,
        [newRef, editTokenHash, formType, formTitle, user?.id ?? null, submitterName, submitterEmail, payloadJson, signatureUrl, ipHash],
      );
      await linkFormAttachments(Number(inserted!.id), attachmentIds, ipHash, user?.id ?? null);
      res.status(201).json({
        ...inserted,
        editToken: newEditToken,
        attachments: await loadSubmissionAttachments(Number(inserted!.id)),
      });
    }),
  );

  router.get(
    "/forms/drafts/lookup",
    asyncHandler(async (req, res) => {
      const reference = String(req.query.reference ?? "").trim();
      const token = String(req.query.token ?? "").trim();
      if (!reference) throw new ApiError(400, "Reference number is required.");
      const user = await currentUser(req, false);
      const row = await queryOne<Record<string, unknown>>(
        `SELECT * FROM "formSubmissions" WHERE "referenceNumber" = $1 LIMIT 1`,
        [reference],
      );
      if (!row) throw new ApiError(404, "No saved form was found for that reference number.");
      const tokenHash = token ? crypto.createHash("sha256").update(token).digest("hex") : "";
      const authorized =
        (user && isAdminRole(user.role)) ||
        (user && Number(row.userId) === user.id) ||
        (tokenHash !== "" && row.editTokenHash === tokenHash);
      if (!authorized) {
        throw new ApiError(403, "Authorization token or signed-in owner account is required to open this draft.");
      }
      const payload = parseJsonSafe<Record<string, unknown>>(row.payloadJson, {});
      const out: Record<string, unknown> = { ...row, payload, attachments: await loadSubmissionAttachments(Number(row.id)) };
      delete out.payloadJson;
      delete out.editTokenHash;
      delete out.ipHash;
      res.json(out);
    }),
  );

  router.get(
    "/forms/my-submissions",
    asyncHandler(async (req, res) => {
      const user = (await currentUser(req, true))!;
      const rows = await query<Record<string, unknown>>(
        `SELECT id, "referenceNumber", "formType", "formTitle", "submitterName", "submitterEmail", status, "payloadJson", "signatureUrl", "linkedEntityType", "linkedEntityId", "submittedAt", "reviewedAt", "reviewNotes", "createdAt", "updatedAt"
         FROM "formSubmissions"
         WHERE "userId" = $1 OR ("submitterEmail" IS NOT NULL AND LOWER("submitterEmail") = LOWER($2))
         ORDER BY "updatedAt" DESC LIMIT 100`,
        [user.id, user.email ?? ""],
      );
      const enriched = await Promise.all(
        rows.map(async (r) => {
          const out: Record<string, unknown> = {
            ...r,
            payload: parseJsonSafe(r.payloadJson, {}),
            attachments: await loadSubmissionAttachments(Number(r.id)),
          };
          delete out.payloadJson;
          return out;
        }),
      );
      res.json(enriched);
    }),
  );

  router.post(
    "/forms/submit",
    asyncHandler(async (req, res) => {
      const user = await currentUser(req, false);
      const ipHash = computeIpHash(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const honeypot = inputString(data, "website", 500);
      if (honeypot) {
        throw new ApiError(400, "Submission could not be completed. Please review the form and try again.");
      }
      if (!user || !isEditorOrAdminRole(user.role)) {
        const rl = await queryOne<{ cnt: number }>(
          `SELECT COUNT(*)::int AS cnt FROM "formSubmissions" WHERE "ipHash" = $1 AND status <> 'draft' AND "createdAt" >= NOW() - INTERVAL '1 hour'`,
          [ipHash],
        );
        if (Number(rl?.cnt ?? 0) >= 15) {
          throw new ApiError(429, "Too many form submissions from this connection. Please try again later.");
        }
      }

      const formType = inputString(data, "formType", 64, true)!;
      const formTitle = inputString(data, "formTitle", 255, true)!;
      const submitterName = inputString(data, "submitterName", 255);
      const submitterEmail = inputString(data, "submitterEmail", 320);
      if (submitterEmail && !isValidEmail(submitterEmail)) {
        throw new ApiError(400, "Please enter a valid email address.");
      }
      const signatureUrl = inputString(data, "signatureUrl", 700);
      if (signatureUrl && !cmsUrlIsValid(signatureUrl)) {
        throw new ApiError(400, "Invalid signature reference.");
      }
      const rawPayload = data.payload;
      if (typeof rawPayload !== "object" || rawPayload === null || Array.isArray(rawPayload)) {
        throw new ApiError(400, "Invalid form payload.");
      }
      const payload = rawPayload as Record<string, unknown>;
      const sanitizedPayload = { ...payload };
      delete sanitizedPayload.password;
      delete sanitizedPayload.confirmPassword;
      const payloadJson = JSON.stringify(sanitizedPayload);
      if (payloadJson.length > 5_000_000) {
        throw new ApiError(400, "Form payload exceeds allowed size.");
      }
      const attachmentIds = Array.isArray(data.attachmentIds) ? data.attachmentIds : [];
      const referenceNumber = inputString(data, "referenceNumber", 40);
      const editToken = inputString(data, "editToken", 128);

      let linkedEntityType: string | null = null;
      let linkedEntityId: number | null = null;
      let deliveryStatus: string | null = null;
      let deliveryMessage: string | null = null;

      if (formType === "resident_registration" || formType === "resident_teacher_registration") {
        const regPayload = {
          ...payload,
          fullName: String(payload.fullName ?? submitterName ?? "").trim(),
          email: String(payload.email ?? submitterEmail ?? "").trim().toLowerCase(),
        };
        const createdResident = await registerResidentApplication(regPayload, user, false);
        linkedEntityType = "resident_teachers";
        linkedEntityId = Number(createdResident.id);
      } else if (formType === "alumni_membership") {
        const fullName = String(payload.name ?? submitterName ?? "").trim();
        const email = String(payload.email ?? submitterEmail ?? "").trim().toLowerCase();
        if (!fullName || !isValidEmail(email)) {
          throw new ApiError(400, "Full name and a valid email address are required.");
        }
        let schoolId: number | null = null;
        const schoolName = String(payload.school ?? "").trim();
        if (schoolName) {
          const sc = await queryOne<{ id: number }>(
            "SELECT id FROM schools WHERE LOWER(name) = LOWER($1) LIMIT 1",
            [schoolName],
          );
          if (sc) schoolId = sc.id;
        }
        const gradYear = payload.year !== undefined && Number.isFinite(Number(payload.year)) ? Number(payload.year) : null;
        const bioText = String(payload.bio ?? "").trim();
        const ttcInfo = String(payload.ttc ?? "").trim();
        const districtInfo = String(payload.district ?? "").trim();
        const metaLine = [
          ttcInfo ? `Host TTC: ${ttcInfo}` : "",
          schoolName ? `School: ${schoolName}` : "",
          districtInfo ? `District: ${districtInfo}` : "",
        ]
          .filter(Boolean)
          .join(" · ");
        const fullBio = [metaLine, bioText].filter(Boolean).join("\n\n") || null;
        const insAl = await queryOne<{ id: number }>(
          `INSERT INTO alumni ("fullName", email, phone, "graduationYear", "schoolId", bio, status)
           VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING id`,
          [fullName, email, String(payload.phone ?? "").trim().slice(0, 64) || null, gradYear, schoolId, fullBio],
        );
        linkedEntityType = "alumni";
        linkedEntityId = Number(insAl!.id);
        await notifyAdmins(
          "alumni_membership_submission",
          "New alumni membership form",
          `${fullName} submitted an A4 Alumni Membership application.`,
          "/admin",
        );
      } else if (formType === "contact_inquiry") {
        const senderName = String(payload.name ?? submitterName ?? "").trim();
        const senderEmail = String(payload.email ?? submitterEmail ?? "").trim().toLowerCase();
        const subject = String(payload.subject ?? "Official PTR Alumni Network Inquiry").trim().slice(0, 200);
        const msgText = String(payload.message ?? "").trim().slice(0, 10000);
        if (!senderName || !isValidEmail(senderEmail) || !msgText) {
          throw new ApiError(400, "Name, valid email, and message are required.");
        }
        const submissionKey = crypto.randomUUID();
        const cm = await queryOne<{ id: number }>(
          `INSERT INTO "contactMessages" ("submissionKey", "senderName", "senderEmail", subject, message, "ipHash", "deliveryStatus")
           VALUES ($1, $2, $3, $4, $5, $6, 'pending') RETURNING id`,
          [submissionKey, senderName, senderEmail, subject, msgText, ipHash],
        );
        linkedEntityType = "contactMessages";
        linkedEntityId = Number(cm!.id);
        deliveryStatus = "pending";
        deliveryMessage = "Message saved for PTRP administrators.";
      }

      let submissionId = 0;
      let finalRef = generateFormReference(formType);
      if (referenceNumber) {
        const existing = await queryOne<Record<string, unknown>>(
          `SELECT * FROM "formSubmissions" WHERE "referenceNumber" = $1 LIMIT 1`,
          [referenceNumber],
        );
        if (existing && existing.status === "draft") {
          const editHash = editToken ? crypto.createHash("sha256").update(editToken).digest("hex") : "";
          const isOwner =
            (user && Number(existing.userId) === user.id) ||
            (user && isAdminRole(user.role)) ||
            (editHash !== "" && existing.editTokenHash === editHash);
          if (isOwner) {
            submissionId = Number(existing.id);
            finalRef = String(existing.referenceNumber);
            await query(
              `UPDATE "formSubmissions"
               SET "formTitle" = $1, "submitterName" = $2, "submitterEmail" = $3, status = 'submitted', "payloadJson" = $4,
                   "signatureUrl" = $5, "linkedEntityType" = $6, "linkedEntityId" = $7, "submittedAt" = NOW(),
                   "userId" = COALESCE("userId", $8), "updatedAt" = NOW()
               WHERE id = $9`,
              [formTitle, submitterName, submitterEmail, payloadJson, signatureUrl, linkedEntityType, linkedEntityId, user?.id ?? null, submissionId],
            );
          }
        }
      }
      if (submissionId === 0) {
        const ins = await queryOne<{ id: number }>(
          `INSERT INTO "formSubmissions"
           ("referenceNumber", "formType", "formTitle", "userId", "submitterName", "submitterEmail", status, "payloadJson", "signatureUrl", "linkedEntityType", "linkedEntityId", "ipHash", "submittedAt")
           VALUES ($1, $2, $3, $4, $5, $6, 'submitted', $7, $8, $9, $10, $11, NOW())
           RETURNING id`,
          [finalRef, formType, formTitle, user?.id ?? null, submitterName, submitterEmail, payloadJson, signatureUrl, linkedEntityType, linkedEntityId, ipHash],
        );
        submissionId = Number(ins!.id);
      }

      await linkFormAttachments(submissionId, attachmentIds, ipHash, user?.id ?? null);

      const resp: Record<string, unknown> = {
        id: submissionId,
        referenceNumber: finalRef,
        formType,
        formTitle,
        status: "submitted",
        linkedEntityType,
        linkedEntityId,
        attachments: await loadSubmissionAttachments(submissionId),
      };
      if (deliveryStatus !== null) {
        resp.deliveryStatus = deliveryStatus;
        resp.deliveryMessage = deliveryMessage;
      }
      res.status(201).json(resp);
    }),
  );

  // =========================================================================
  // Public Best Practices Library & Resident Teachers Directory
  // =========================================================================
  router.get(
    "/public/best-practices",
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 24, 100);
      const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);
      const search = String(req.query.search ?? "").trim();
      const school = String(req.query.school ?? "").trim();
      const subject = String(req.query.subject ?? "").trim();
      const level = String(req.query.level ?? "").trim();
      const strategy = String(req.query.strategy ?? "").trim();
      const cohort = String(req.query.cohort ?? "").trim();
      const featured = String(req.query.featured ?? "");

      const conditions = [`rbp.status = 'published'`];
      const params: unknown[] = [];
      let p = 1;

      if (search) {
        const like = `%${search}%`;
        conditions.push(
          `(rbp.title ILIKE $${p} OR rbp.description ILIKE $${p} OR rbp."teachingChallenge" ILIKE $${p} OR rbp.strategy ILIKE $${p} OR rbp.subject ILIKE $${p} OR rt."fullName" ILIKE $${p})`,
        );
        params.push(like);
        p++;
      }
      if (school) {
        conditions.push(`COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") = $${p++}`);
        params.push(school);
      }
      if (subject) {
        conditions.push(`(rbp.subject ILIKE $${p} OR rbp.category = $${p + 1})`);
        params.push(`%${subject}%`, subject);
        p += 2;
      }
      if (level) {
        conditions.push(`rbp."educationLevel" = $${p++}`);
        params.push(level);
      }
      if (strategy) {
        conditions.push(`(rbp.category = $${p} OR rbp.strategy ILIKE $${p + 1})`);
        params.push(strategy, `%${strategy}%`);
        p += 2;
      }
      if (cohort) {
        conditions.push(`COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) = $${p++}`);
        params.push(cohort);
      }
      if (featured === "1" || featured === "true") {
        conditions.push(`rbp."isFeatured" = 1`);
      }

      params.push(limit, offset);
      const sql = `SELECT rbp.*,
                          rt."fullName" AS "teacherName",
                          rt."photoUrl" AS "teacherPhoto",
                          COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "resolvedSchool",
                          COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) AS "resolvedCohort",
                          (SELECT COUNT(*)::int FROM best_practice_attachments bpa WHERE bpa."practiceId" = rbp.id) AS "attachmentCount",
                          (SELECT COUNT(*)::int FROM best_practice_comments bpc WHERE bpc."practiceId" = rbp.id AND bpc.status = 'visible') AS "commentCount"
                   FROM resident_best_practices rbp
                   LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
                   WHERE ${conditions.join(" AND ")}
                   ORDER BY rbp."isFeatured" DESC, rbp."displayOrder" ASC, COALESCE(rbp."publishedAt", rbp."updatedAt") DESC
                   LIMIT $${p++} OFFSET $${p}`;

      res.json(await query(sql, params));
    }),
  );

  router.get(
    "/public/best-practices/:id",
    asyncHandler(async (req, res) => {
      const practiceId = Number(req.params.id);
      if (!Number.isInteger(practiceId) || practiceId <= 0) {
        throw new ApiError(404, "Published best practice not found.");
      }
      const practice = await queryOne<Record<string, unknown>>(
        `SELECT rbp.*,
                rt."fullName" AS "teacherName",
                rt."photoUrl" AS "teacherPhoto",
                rt.position AS "teacherPosition",
                COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "resolvedSchool",
                COALESCE(NULLIF(rbp.cohort, ''), rt.cohort) AS "resolvedCohort"
         FROM resident_best_practices rbp
         LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         WHERE rbp.id = $1 AND rbp.status = 'published'
         LIMIT 1`,
        [practiceId],
      );
      if (!practice) throw new ApiError(404, "Published best practice not found.");

      const attachments = await query(
        `SELECT * FROM best_practice_attachments WHERE "practiceId" = $1 ORDER BY id ASC`,
        [practiceId],
      );
      const comments = await query(
        `SELECT id, "practiceId", "userId", "residentTeacherId", "authorName", body, status, "createdAt"
         FROM best_practice_comments
         WHERE "practiceId" = $1 AND status = 'visible'
         ORDER BY "createdAt" ASC`,
        [practiceId],
      );
      const related = await query(
        `SELECT rbp.id, rbp.title, rbp.category, rbp.subject, rbp."educationLevel",
                COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "resolvedSchool",
                rt."fullName" AS "teacherName", rbp."publishedAt"
         FROM resident_best_practices rbp
         LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         WHERE rbp.status = 'published' AND rbp.id <> $1 AND (rbp.category = $2 OR rbp.subject = $3)
         ORDER BY rbp."isFeatured" DESC, COALESCE(rbp."publishedAt", rbp."updatedAt") DESC
         LIMIT 3`,
        [practiceId, String(practice.category ?? ""), String(practice.subject ?? "")],
      );

      res.json({ ...practice, attachments, comments, related });
    }),
  );

  router.post(
    "/public/best-practices/:id/comments",
    asyncHandler(async (req, res) => {
      const practiceId = Number(req.params.id);
      const practice = await queryOne<{ id: number; title: string; userId: number | null }>(
        `SELECT id, title, "userId" FROM resident_best_practices WHERE id = $1 AND status = 'published' LIMIT 1`,
        [practiceId],
      );
      if (!practice) throw new ApiError(404, "Published best practice not found.");

      const user = (await currentUser(req, true))!;
      let residentId: number | null = null;
      let authorName = user.name || "PTRP Member";
      if (!isEditorOrAdminRole(user.role)) {
        const ctx = await requireApprovedResident(req);
        residentId = Number(ctx.resident.id);
        authorName = String(ctx.resident.fullName ?? authorName);
      }

      const data = (req.body ?? {}) as Record<string, unknown>;
      const body = inputString(data, "body", 3000, true)!;
      const inserted = await queryOne<Record<string, unknown>>(
        `INSERT INTO best_practice_comments ("practiceId", "userId", "residentTeacherId", "authorName", body, status)
         VALUES ($1, $2, $3, $4, $5, 'visible') RETURNING *`,
        [practiceId, user.id, residentId, authorName, body],
      );

      if (practice.userId && practice.userId !== user.id) {
        await createNotification(
          practice.userId,
          "practice_comment",
          "New comment on your best practice",
          `${authorName} commented on "${practice.title}".`,
          `/practices/${practiceId}`,
        );
      }
      res.status(201).json(inserted);
    }),
  );

  router.post(
    "/public/best-practices/comments/:id/report",
    asyncHandler(async (req, res) => {
      const user = (await currentUser(req, true))!;
      const commentId = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const reason = inputString(data, "reason", 500, true)!;
      const updated = await queryOne<{ id: number }>(
        `UPDATE best_practice_comments
         SET status = 'reported', "reportReason" = $1, "reportedBy" = $2, "updatedAt" = NOW()
         WHERE id = $3 RETURNING id`,
        [reason, user.id, commentId],
      );
      if (!updated) throw new ApiError(404, "Comment not found.");
      await notifyAdmins(
        "reported_comment",
        "Reported best practice comment",
        `A comment (#${commentId}) was reported: ${reason}`,
        "/admin",
      );
      res.json({ success: true, message: "Comment flagged for moderator review." });
    }),
  );

  router.get(
    "/resident-teachers",
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 50, 200);
      const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);
      const search = String(req.query.search ?? "").trim();
      const school = String(req.query.school ?? "").trim();
      const district = String(req.query.district ?? "").trim();
      const cohort = String(req.query.cohort ?? "").trim();
      const practice = String(req.query.practice ?? "").trim();
      const role = String(req.query.role ?? "").trim();
      const featured = String(req.query.featured ?? "");

      const conditions = [`status = 'published'`, `COALESCE("publicConsent", 1) = 1`];
      const params: unknown[] = [];
      let p = 1;

      if (search) {
        const like = `%${search}%`;
        conditions.push(
          `("fullName" ILIKE $${p} OR bio ILIKE $${p} OR contributions ILIKE $${p} OR subjects ILIKE $${p})`,
        );
        params.push(like);
        p++;
      }
      if (school) {
        conditions.push(`"modelSchool" = $${p++}`);
        params.push(school);
      }
      if (district) {
        conditions.push(`district = $${p++}`);
        params.push(district);
      }
      if (cohort) {
        conditions.push(`cohort = $${p++}`);
        params.push(cohort);
      }
      if (practice) {
        conditions.push(`"bestPractice" = $${p++}`);
        params.push(practice);
      }
      if (role) {
        conditions.push(`position = $${p++}`);
        params.push(role);
      }
      if (featured === "1" || featured === "true") {
        conditions.push(`"isFeatured" = 1`);
      }

      params.push(limit, offset);
      const rows = await query<Record<string, unknown>>(
        `SELECT * FROM resident_teachers
         WHERE ${conditions.join(" AND ")}
         ORDER BY "isFeatured" DESC, "displayOrder" ASC, "fullName" ASC
         LIMIT $${p++} OFFSET $${p}`,
        params,
      );
      res.json(rows.map(sanitizePublicResident));
    }),
  );

  router.get(
    "/resident-teachers/:id",
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        throw new ApiError(404, "Resident teacher not found.");
      }
      const row = await queryOne<Record<string, unknown>>(
        `SELECT * FROM resident_teachers WHERE id = $1 AND status = 'published' AND COALESCE("publicConsent", 1) = 1 LIMIT 1`,
        [id],
      );
      if (!row) throw new ApiError(404, "Resident teacher not found.");
      const bestPractices = await query(
        `SELECT * FROM resident_best_practices WHERE "teacherId" = $1 AND status = 'published' ORDER BY COALESCE("publishedAt", "createdAt") DESC`,
        [id],
      );
      res.json({ ...sanitizePublicResident(row), bestPractices });
    }),
  );

  router.get(
    "/resident-best-practices",
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 50, 200);
      const category = String(req.query.category ?? "").trim();
      const teacherId = req.query.teacherId ? Number(req.query.teacherId) : 0;

      const conditions = [`rbp.status = 'published'`, `rt.status IN ('approved', 'published')`];
      const params: unknown[] = [];
      let p = 1;
      if (category) {
        conditions.push(`rbp.category = $${p++}`);
        params.push(category);
      }
      if (teacherId > 0) {
        conditions.push(`rbp."teacherId" = $${p++}`);
        params.push(teacherId);
      }
      params.push(limit);
      const rows = await query(
        `SELECT rbp.*, rt."fullName" AS "teacherName", COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "modelSchool"
         FROM resident_best_practices rbp
         JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         WHERE ${conditions.join(" AND ")}
         ORDER BY COALESCE(rbp."publishedAt", rbp."updatedAt") DESC
         LIMIT $${p}`,
        params,
      );
      res.json(rows);
    }),
  );

  router.post(
    "/resident-teachers/register",
    asyncHandler(async (req, res) => {
      const created = await registerResidentApplication((req.body ?? {}) as Record<string, unknown>, null, false);
      res.status(201).json(created);
    }),
  );

  // =========================================================================
  // Social Media Integration - Public
  // =========================================================================
  router.get("/social/platforms", (_req, res) => {
    res.json({
      facebook: {
        name: "Facebook",
        icon: "facebook",
        configured: Boolean(process.env.SOCIAL_FACEBOOK_APP_ID && process.env.SOCIAL_FACEBOOK_APP_SECRET),
        oauthUrl: null,
      },
      instagram: {
        name: "Instagram",
        icon: "instagram",
        configured: Boolean(process.env.SOCIAL_INSTAGRAM_APP_ID && process.env.SOCIAL_INSTAGRAM_APP_SECRET),
        oauthUrl: null,
      },
      youtube: {
        name: "YouTube",
        icon: "youtube",
        configured: Boolean(process.env.SOCIAL_YOUTUBE_API_KEY),
        oauthUrl: null,
      },
      tiktok: {
        name: "TikTok",
        icon: "tiktok",
        configured: Boolean(process.env.SOCIAL_TIKTOK_APP_ID && process.env.SOCIAL_TIKTOK_APP_SECRET),
        oauthUrl: null,
      },
    });
  });

  router.get(
    "/social/posts",
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 40, 150);
      const platform = String(req.query.platform ?? "").trim();
      const section = String(req.query.section ?? "").trim();
      const category = String(req.query.category ?? "").trim();
      const featured = String(req.query.featured ?? "");
      const school = String(req.query.school ?? "").trim();

      const conditions = [`sp."websiteStatus" IN ('approved', 'published')`];
      const params: unknown[] = [];
      let p = 1;
      if (platform) {
        conditions.push(`sp.platform = $${p++}`);
        params.push(platform);
      }
      if (section) {
        conditions.push(`sp."websiteSection" = $${p++}`);
        params.push(section);
      }
      if (category) {
        conditions.push(`sp.category = $${p++}`);
        params.push(category);
      }
      if (featured === "1" || featured === "true") {
        conditions.push(`sp."isFeatured" = 1`);
      }
      if (school) {
        conditions.push(`(sp."schoolName" = $${p} OR sp.message ILIKE $${p + 1})`);
        params.push(school, `%${school}%`);
        p += 2;
      }

      params.push(limit);
      const rows = await query(
        `SELECT sp.*,
                COALESCE(sa."accountName", sp."authorName", 'PTR Alumni Network') AS "accountName",
                COALESCE(sa.platform, sp.platform) AS "accountPlatform"
         FROM social_posts sp
         LEFT JOIN social_accounts sa ON sp."accountId" = sa.id
         WHERE ${conditions.join(" AND ")}
         ORDER BY sp."isFeatured" DESC, sp."displayOrder" ASC, COALESCE(sp."publishedAt", sp."createdAt") DESC
         LIMIT $${p}`,
        params,
      );
      res.json(rows);
    }),
  );

  // Public Cohorts
  router.get(
    "/cohorts",
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT id, name, "yearRange", "hostTtcs", description, "startDate", "endDate", status
           FROM cohorts
           WHERE status IN ('active', 'completed', 'planned')
           ORDER BY "startDate" DESC NULLS LAST, id DESC`,
        ),
      );
    }),
  );

  // Public Stakeholders (published & visible only)
  router.get(
    "/stakeholders",
    asyncHandler(async (req, res) => {
      const categorySlug = String(req.query.category ?? "").trim();
      const conditions = [`s.status = 'published'`, `COALESCE(s."publicVisible", 1) = 1`, `COALESCE(sc."isVisible", 1) = 1`];
      const params: unknown[] = [];
      if (categorySlug) {
        conditions.push(`sc.slug = $1`);
        params.push(categorySlug);
      }
      res.json(
        await query(
          `SELECT s.id, s."categoryId", s."fullName", s.position, s.organization, s.district,
                  s."photoUrl", s.bio, s.achievements, s.expertise, s."appointmentPeriod", s."displayOrder",
                  sc.name AS "categoryName", sc.slug AS "categorySlug"
           FROM stakeholders s
           LEFT JOIN stakeholder_categories sc ON s."categoryId" = sc.id
           WHERE ${conditions.join(" AND ")}
           ORDER BY COALESCE(sc."displayOrder", 99) ASC, s."displayOrder" ASC, s."fullName" ASC`,
          params,
        ),
      );
    }),
  );

  return router;
}
