import crypto from "crypto";
import bcrypt from "bcryptjs";
import { Router, type NextFunction, type Request, type Response } from "express";
import { query, queryOne } from "./db.js";
import {
  ALLOWED_BANNER_SLUGS,
  ApiError,
  asyncHandler,
  CMS_PAGE_SLUGS,
  cmsTextIsValid,
  cmsUrlIsValid,
  inputString,
  isAdminRole,
  isSensitiveSettingKey,
  isValidEmail,
  loadSubmissionAttachments,
  logAdminActivity,
  notifyAdmins,
  parseJsonSafe,
  queryLimit,
  requireAdmin,
  requireEditor,
  saveBase64Blob,
} from "./helpers.js";

const adminOnly = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await requireAdmin(req);
  next();
});

const editorOrAdmin = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await requireEditor(req);
  next();
});

const ALLOWED_BANNER_POSITIONS = ["center", "center 35%", "center 65%", "left center", "right center"];
const ALLOWED_SLIDE_POSITIONS = ["center", "center 25%", "center 35%", "center 40%", "center 65%", "left center", "right center"];

export function createAdminCmsRouter(): Router {
  const router = Router();

  // ---------- Overview & Recent Updates ----------
  router.get(
    "/overview",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const row = await queryOne<Record<string, number>>(`
        SELECT
          (13 + (SELECT COUNT(*)::int FROM "siteContent" WHERE status = 'published' AND slug NOT IN ('home','about','network','impact','news','gallery','alumni','resources','partners','contact','team','residents','register-resident')))::int AS "publicPageCount",
          ((SELECT COUNT(*)::int FROM "siteContent") +
           (SELECT COUNT(*)::int FROM "newsArticles") +
           (SELECT COUNT(*)::int FROM "galleryItems") +
           (SELECT COUNT(*)::int FROM schools) +
           (SELECT COUNT(*)::int FROM teachers) +
           (SELECT COUNT(*)::int FROM alumni) +
           (SELECT COUNT(*)::int FROM "bestPractices") +
           (SELECT COUNT(*)::int FROM coordinators) +
           (SELECT COUNT(*)::int FROM mentors) +
           (SELECT COUNT(*)::int FROM resident_teachers) +
           (SELECT COUNT(*)::int FROM resident_best_practices))::int AS "contentCount",
          ((SELECT COUNT(*)::int FROM "siteContent" WHERE status = 'published') +
           (SELECT COUNT(*)::int FROM "newsArticles" WHERE status = 'published') +
           (SELECT COUNT(*)::int FROM "galleryItems" WHERE status = 'approved') +
           (SELECT COUNT(*)::int FROM schools WHERE status = 'published') +
           (SELECT COUNT(*)::int FROM teachers WHERE status = 'approved') +
           (SELECT COUNT(*)::int FROM alumni WHERE status = 'approved') +
           (SELECT COUNT(*)::int FROM "bestPractices" WHERE status = 'published') +
           (SELECT COUNT(*)::int FROM coordinators WHERE status = 'published' AND "isVisible" = 1) +
           (SELECT COUNT(*)::int FROM mentors WHERE status = 'published' AND "isVisible" = 1) +
           (SELECT COUNT(*)::int FROM resident_teachers WHERE status IN ('approved','published')))::int AS "publishedCount",
          ((SELECT COUNT(*)::int FROM "siteContent" WHERE status = 'draft') +
           (SELECT COUNT(*)::int FROM "newsArticles" WHERE status = 'draft') +
           (SELECT COUNT(*)::int FROM "galleryItems" WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM schools WHERE status = 'draft') +
           (SELECT COUNT(*)::int FROM teachers WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM alumni WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM "bestPractices" WHERE status = 'draft') +
           (SELECT COUNT(*)::int FROM coordinators WHERE status = 'draft' OR "isVisible" = 0) +
           (SELECT COUNT(*)::int FROM mentors WHERE status = 'draft' OR "isVisible" = 0) +
           (SELECT COUNT(*)::int FROM resident_teachers WHERE status IN ('pending','unpublished')))::int AS "draftCount",
          (SELECT COUNT(*)::int FROM "mediaAssets") AS "mediaCount",
          (SELECT COUNT(*)::int FROM "mediaAssets" WHERE status = 'pending') AS "pendingMediaCount",
          (SELECT COUNT(*)::int FROM "contactMessages" WHERE "readAt" IS NULL) AS "unreadMessageCount",
          (SELECT COUNT(*)::int FROM users) AS "userCount",
          (SELECT COUNT(*)::int FROM users WHERE role IN ('admin','super_admin')) AS "adminCount",
          (SELECT COUNT(*)::int FROM schools) AS "schoolCount",
          (SELECT COUNT(*)::int FROM teachers) AS "teacherCount",
          (SELECT COUNT(*)::int FROM resident_teachers) AS "residentTeacherCount",
          ((SELECT COUNT(*)::int FROM alumni) + (SELECT COUNT(*)::int FROM resident_teachers WHERE "isAlumni" = 1))::int AS "alumniCount",
          (SELECT COUNT(*)::int FROM "newsArticles") AS "newsCount",
          (SELECT COUNT(*)::int FROM "galleryItems") AS "galleryCount",
          (SELECT COUNT(*)::int FROM "bestPractices") AS "practiceCount",
          (SELECT COUNT(*)::int FROM teachers WHERE status = 'pending') AS "pendingTeachers",
          (SELECT COUNT(*)::int FROM resident_teachers WHERE status = 'pending') AS "pendingResidentTeachers",
          ((SELECT COUNT(*)::int FROM alumni WHERE status = 'pending') + (SELECT COUNT(*)::int FROM resident_teachers WHERE "isAlumni" = 1 AND status = 'pending'))::int AS "pendingAlumni",
          (SELECT COUNT(*)::int FROM social_accounts WHERE status = 'connected') AS "socialCount",
          (SELECT COUNT(*)::int FROM partners) AS "partnerCount",
          (SELECT COUNT(*)::int FROM resources) AS "resourceCount",
          (SELECT COUNT(*)::int FROM "impactRecords") AS "impactCount",
          (SELECT COUNT(*)::int FROM "galleryAlbums") AS "galleryAlbumCount",
          (SELECT COUNT(*)::int FROM resident_teachers WHERE status IN ('pending','under_review')) AS "pendingResidentApplications",
          (SELECT COUNT(*)::int FROM resident_best_practices WHERE status IN ('pending_review','changes_requested')) AS "pendingBestPractices",
          (SELECT COUNT(*)::int FROM resident_best_practices WHERE status = 'published') AS "publishedBestPractices",
          (SELECT COUNT(*)::int FROM "formSubmissions") AS "formSubmissionCount",
          (SELECT COUNT(*)::int FROM "formSubmissions" WHERE status IN ('submitted','under_review')) AS "pendingFormSubmissions",
          ((SELECT COUNT(*)::int FROM teachers WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM alumni WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM resident_teachers WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM "mediaAssets" WHERE status = 'pending') +
           (SELECT COUNT(*)::int FROM social_posts WHERE "websiteStatus" = 'pending') +
           (SELECT COUNT(*)::int FROM "formSubmissions" WHERE status IN ('submitted','under_review')))::int AS "attentionCount"
      `);
      const out: Record<string, number> = {};
      if (row) {
        for (const [k, v] of Object.entries(row)) out[k] = Number(v ?? 0);
      }
      res.json(out);
    }),
  );

  router.get(
    "/recent-updates",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const updates = await query(`
        SELECT id, title, "contentType", "updatedAt" FROM (
          SELECT id, title, 'Page' AS "contentType", "updatedAt" FROM "siteContent"
          UNION ALL SELECT id, title, 'News', "updatedAt" FROM "newsArticles"
          UNION ALL SELECT id, title, 'Gallery', "createdAt" AS "updatedAt" FROM "galleryItems"
          UNION ALL SELECT id, name AS title, 'School', "updatedAt" FROM schools
          UNION ALL SELECT id, "fullName" AS title, 'Coordinator', "updatedAt" FROM coordinators
          UNION ALL SELECT id, "fullName" AS title, 'Mentor', "updatedAt" FROM mentors
          UNION ALL SELECT id, "fullName" AS title, 'Resident teacher', "updatedAt" FROM resident_teachers
        ) recent
        ORDER BY "updatedAt" DESC LIMIT 10
      `);
      res.json(updates);
    }),
  );

  // ---------- Contact Messages ----------
  router.get(
    "/contact-messages",
    adminOnly,
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 100, 200);
      const status = String(req.query.status ?? "").trim();
      const params: unknown[] = [];
      let where = "";
      if (status === "unread") where = `WHERE "readAt" IS NULL`;
      else if (status === "read") where = `WHERE "readAt" IS NOT NULL`;
      else if (["new", "responded", "archived"].includes(status)) {
        where = `WHERE "workflowStatus" = $1`;
        params.push(status);
      } else if (["pending", "sending", "sent", "failed"].includes(status)) {
        where = `WHERE "deliveryStatus" = $1`;
        params.push(status);
      }
      params.push(limit);
      const rows = await query(
        `SELECT id, "senderName", "senderEmail", subject, message, "deliveryStatus", "deliveryError", "deliveryAttempts",
                "lastAttemptAt", "deliveredAt", "readAt", "workflowStatus", "responseNote", "respondedAt", "createdAt"
         FROM "contactMessages" ${where}
         ORDER BY ("readAt" IS NULL) DESC, "createdAt" DESC LIMIT $${params.length}`,
        params,
      );
      res.json(rows);
    }),
  );

  router.patch(
    "/contact-messages/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = (await requireAdmin(req))!;
      const id = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const workflowStatus = String(data.workflowStatus ?? "");
      if (!["new", "read", "responded", "archived"].includes(workflowStatus)) {
        throw new ApiError(400, "Invalid contact message status.");
      }
      const responseNote = inputString(data, "responseNote", 4000);
      const extraRead = workflowStatus === "read" || workflowStatus === "responded" ? `, "readAt" = COALESCE("readAt", NOW())` : "";
      const extraResp = workflowStatus === "responded" ? `, "respondedAt" = NOW()` : "";
      await query(
        `UPDATE "contactMessages"
         SET "workflowStatus" = $1, "responseNote" = COALESCE($2, "responseNote"), "updatedAt" = NOW() ${extraRead} ${extraResp}
         WHERE id = $3`,
        [workflowStatus, responseNote, id],
      );
      await logAdminActivity(actor.id, "updated_contact_message_status", "contactMessages", id, { workflowStatus });
      res.json({ success: true, workflowStatus });
    }),
  );

  router.patch(
    "/contact-messages/:id/read",
    adminOnly,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const row = await queryOne<{ id: number }>(
        `UPDATE "contactMessages" SET "readAt" = COALESCE("readAt", NOW()), "updatedAt" = NOW() WHERE id = $1 RETURNING id`,
        [id],
      );
      if (!row) throw new ApiError(404, "Contact message not found.");
      res.json({ success: true });
    }),
  );

  router.post(
    "/contact-messages/:id/retry",
    adminOnly,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const existing = await queryOne(`SELECT id FROM "contactMessages" WHERE id = $1 LIMIT 1`, [id]);
      if (!existing) throw new ApiError(404, "Contact message not found.");
      res.json({
        id,
        deliveryStatus: "pending",
        message: "SMTP email relay is disabled in serverless mode; message remains safely stored in the Admin Inbox.",
      });
    }),
  );

  router.delete(
    "/contact-messages/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const row = await queryOne<{ id: number }>(
        `DELETE FROM "contactMessages" WHERE id = $1 RETURNING id`,
        [Number(req.params.id)],
      );
      if (!row) throw new ApiError(404, "Contact message not found.");
      res.json({ success: true });
    }),
  );

  // ---------- Form Submissions ----------
  router.get(
    "/form-submissions",
    adminOnly,
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 100, 300);
      const formType = String(req.query.formType ?? "").trim();
      const status = String(req.query.status ?? "").trim();
      const search = String(req.query.search ?? "").trim();
      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (formType && formType !== "all") {
        conditions.push(`fs."formType" = $${p++}`);
        params.push(formType);
      }
      if (status && status !== "all") {
        conditions.push(`fs.status = $${p++}`);
        params.push(status);
      }
      if (search) {
        const like = `%${search}%`;
        conditions.push(`(fs."referenceNumber" ILIKE $${p} OR fs."submitterName" ILIKE $${p} OR fs."submitterEmail" ILIKE $${p} OR fs."formTitle" ILIKE $${p})`);
        params.push(like);
        p++;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      params.push(limit);
      const rows = await query(
        `SELECT fs.id, fs."referenceNumber", fs."formType", fs."formTitle", fs."userId", fs."submitterName", fs."submitterEmail",
                fs.status, fs."linkedEntityType", fs."linkedEntityId", fs."submittedAt", fs."reviewedAt", fs."reviewNotes",
                fs."createdAt", fs."updatedAt",
                (SELECT COUNT(*)::int FROM "formAttachments" fa WHERE fa."submissionId" = fs.id) AS "attachmentCount",
                u.name AS "reviewerName"
         FROM "formSubmissions" fs
         LEFT JOIN users u ON fs."reviewedBy" = u.id
         ${where}
         ORDER BY fs."updatedAt" DESC LIMIT $${p}`,
        params,
      );
      res.json(rows);
    }),
  );

  router.get(
    "/form-submissions/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const row = await queryOne<Record<string, unknown>>(
        `SELECT fs.*, u.name AS "reviewerName"
         FROM "formSubmissions" fs LEFT JOIN users u ON fs."reviewedBy" = u.id
         WHERE fs.id = $1 LIMIT 1`,
        [id],
      );
      if (!row) throw new ApiError(404, "Form submission not found.");
      const out: Record<string, unknown> = {
        ...row,
        payload: parseJsonSafe(row.payloadJson, {}),
        attachments: await loadSubmissionAttachments(id),
      };
      delete out.payloadJson;
      delete out.editTokenHash;
      delete out.ipHash;
      res.json(out);
    }),
  );

  router.patch(
    "/form-submissions/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const status = String(data.status ?? "");
      if (!["draft", "submitted", "under_review", "approved", "rejected"].includes(status)) {
        throw new ApiError(400, "Invalid submission status.");
      }
      const reviewNotes = inputString(data, "reviewNotes", 4000);
      const syncLinked = Boolean(data.syncLinked);

      const row = await queryOne<Record<string, unknown>>(
        `SELECT * FROM "formSubmissions" WHERE id = $1 LIMIT 1`,
        [id],
      );
      if (!row) throw new ApiError(404, "Form submission not found.");

      await query(
        `UPDATE "formSubmissions" SET status = $1, "reviewNotes" = $2, "reviewedAt" = NOW(), "reviewedBy" = $3, "updatedAt" = NOW() WHERE id = $4`,
        [status, reviewNotes, actor.id, id],
      );

      if (syncLinked && row.linkedEntityId && (status === "approved" || status === "rejected")) {
        const linkedId = Number(row.linkedEntityId);
        if (row.linkedEntityType === "resident_teachers") {
          await query(
            `UPDATE resident_teachers SET status = $1, "reviewedAt" = NOW(), "reviewedBy" = $2, "updatedAt" = NOW() WHERE id = $3`,
            [status, actor.id, linkedId],
          );
        } else if (row.linkedEntityType === "alumni") {
          await query(`UPDATE alumni SET status = $1, "updatedAt" = NOW() WHERE id = $2`, [status, linkedId]);
        }
      }

      await logAdminActivity(actor.id, "reviewed_form_submission", "formSubmissions", id, {
        referenceNumber: row.referenceNumber,
        status,
      });

      const updated = await queryOne<Record<string, unknown>>(
        `SELECT fs.*, u.name AS "reviewerName" FROM "formSubmissions" fs LEFT JOIN users u ON fs."reviewedBy" = u.id WHERE fs.id = $1 LIMIT 1`,
        [id],
      );
      const out: Record<string, unknown> = {
        ...updated,
        payload: parseJsonSafe(updated?.payloadJson, {}),
        attachments: await loadSubmissionAttachments(id),
      };
      delete out.payloadJson;
      delete out.editTokenHash;
      delete out.ipHash;
      res.json(out);
    }),
  );

  router.delete(
    "/form-submissions/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const deleted = await queryOne<{ id: number }>(
        `DELETE FROM "formSubmissions" WHERE id = $1 RETURNING id`,
        [id],
      );
      if (!deleted) throw new ApiError(404, "Form submission not found.");
      await logAdminActivity(actor.id, "deleted_form_submission", "formSubmissions", id, { deletedId: id });
      res.json({ success: true });
    }),
  );

  // ---------- Banners, Slides & Appearance ----------
  router.get(
    "/banners",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT slug, eyebrow, title, description, "imageUrl", "imageAlt", "imagePosition", "isVisible", "updatedAt"
           FROM "pageBanners" ORDER BY slug ASC`,
        ),
      );
    }),
  );

  router.post(
    "/banners",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const slug = inputString(data, "slug", 80, true)!;
      if (!(ALLOWED_BANNER_SLUGS as readonly string[]).includes(slug)) {
        throw new ApiError(400, "Unknown public page banner.");
      }
      const eyebrow = inputString(data, "eyebrow", 120) ?? "";
      const title = inputString(data, "title", 255) ?? "";
      const description = inputString(data, "description", 1000) ?? "";
      const imageUrl = inputString(data, "imageUrl", 700) ?? "";
      const imageAlt = inputString(data, "imageAlt", 255) ?? "";
      const imagePosition = inputString(data, "imagePosition", 24) ?? "center";
      if (!ALLOWED_BANNER_POSITIONS.includes(imagePosition)) {
        throw new ApiError(400, "Invalid banner image position.");
      }
      if (typeof data.isVisible !== "boolean" && data.isVisible !== 0 && data.isVisible !== 1) {
        throw new ApiError(400, "Banner image visibility must be true or false.");
      }
      if (imageUrl && !cmsUrlIsValid(imageUrl)) {
        throw new ApiError(400, "Banner image URL must be a local path or an http/https URL.");
      }
      const isVisible = data.isVisible ? 1 : 0;

      const row = await queryOne(
        `INSERT INTO "pageBanners" (slug, eyebrow, title, description, "imageUrl", "imageAlt", "imagePosition", "isVisible", "updatedBy")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (slug) DO UPDATE SET
           eyebrow = EXCLUDED.eyebrow, title = EXCLUDED.title, description = EXCLUDED.description,
           "imageUrl" = EXCLUDED."imageUrl", "imageAlt" = EXCLUDED."imageAlt", "imagePosition" = EXCLUDED."imagePosition",
           "isVisible" = EXCLUDED."isVisible", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()
         RETURNING slug, eyebrow, title, description, "imageUrl", "imageAlt", "imagePosition", "isVisible", "updatedAt"`,
        [slug, eyebrow, title, description, imageUrl, imageAlt, imagePosition, isVisible, user.id],
      );
      res.json(row);
    }),
  );

  router.delete(
    "/banners/:slug",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const slug = String(req.params.slug ?? "");
      if (!(ALLOWED_BANNER_SLUGS as readonly string[]).includes(slug)) {
        throw new ApiError(400, "Unknown public page banner.");
      }
      await query(`DELETE FROM "pageBanners" WHERE slug = $1`, [slug]);
      res.json({ success: true });
    }),
  );

  router.get(
    "/appearance",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      const rows = await query<Record<string, unknown>>(
        `SELECT slug, "transitionEffect", "intervalMs", "overlayOpacity", "glassBlurPx", "themePreset", "updatedAt"
         FROM "pageAppearance" ORDER BY slug ASC`,
      );
      res.json(
        rows.map((r) => ({
          ...r,
          intervalMs: Number(r.intervalMs),
          overlayOpacity: Number(r.overlayOpacity),
          glassBlurPx: Number(r.glassBlurPx),
        })),
      );
    }),
  );

  router.post(
    "/appearance",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const slug = inputString(data, "slug", 80, true)!;
      if (!(ALLOWED_BANNER_SLUGS as readonly string[]).includes(slug)) {
        throw new ApiError(400, "Unknown public page.");
      }
      const effect = String(data.transitionEffect ?? "crossfade");
      if (!["crossfade", "zoom", "slide"].includes(effect)) {
        throw new ApiError(400, "Invalid transition effect.");
      }
      const intervalMs = Math.max(2500, Math.min(20000, Math.round(Number(data.intervalMs ?? 6500) || 6500)));
      const overlayOpacity = Math.max(0.2, Math.min(0.95, Number(data.overlayOpacity ?? 0.72) || 0.72));
      const glassBlurPx = Math.max(0, Math.min(32, Math.round(Number(data.glassBlurPx ?? 18) || 18)));
      const themePreset = String(data.themePreset ?? "navy-institutional");
      if (!["navy-institutional", "slate-editorial", "teal-modern", "warm-academic"].includes(themePreset)) {
        throw new ApiError(400, "Invalid theme preset.");
      }

      const row = await queryOne<Record<string, unknown>>(
        `INSERT INTO "pageAppearance" (slug, "transitionEffect", "intervalMs", "overlayOpacity", "glassBlurPx", "themePreset", "updatedBy")
         VALUES ($1,$2,$3,$4,$5,$6,$7)
         ON CONFLICT (slug) DO UPDATE SET
           "transitionEffect" = EXCLUDED."transitionEffect", "intervalMs" = EXCLUDED."intervalMs",
           "overlayOpacity" = EXCLUDED."overlayOpacity", "glassBlurPx" = EXCLUDED."glassBlurPx",
           "themePreset" = EXCLUDED."themePreset", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()
         RETURNING slug, "transitionEffect", "intervalMs", "overlayOpacity", "glassBlurPx", "themePreset", "updatedAt"`,
        [slug, effect, intervalMs, overlayOpacity, glassBlurPx, themePreset, user.id],
      );
      res.json({
        ...row,
        intervalMs: Number(row!.intervalMs),
        overlayOpacity: Number(row!.overlayOpacity),
        glassBlurPx: Number(row!.glassBlurPx),
      });
    }),
  );

  router.get(
    "/slides",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const slug = String(req.query.slug ?? "").trim();
      if (slug) {
        res.json(
          await query(
            `SELECT * FROM "pageSlides" WHERE "pageSlug" = $1 ORDER BY "sortOrder" ASC, id ASC`,
            [slug],
          ),
        );
        return;
      }
      res.json(await query(`SELECT * FROM "pageSlides" ORDER BY "pageSlug" ASC, "sortOrder" ASC, id ASC`));
    }),
  );

  router.post(
    "/slides",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const pageSlug = inputString(data, "pageSlug", 80, true)!;
      if (!(ALLOWED_BANNER_SLUGS as readonly string[]).includes(pageSlug)) {
        throw new ApiError(400, "Unknown public page.");
      }
      const imageUrl = inputString(data, "imageUrl", 700, true)!;
      if (!cmsUrlIsValid(imageUrl)) {
        throw new ApiError(400, "Slide image URL must be a local path or http/https URL.");
      }
      const title = inputString(data, "title", 255) ?? "";
      const caption = inputString(data, "caption", 500) ?? "";
      const altText = inputString(data, "altText", 255) ?? "";
      let imagePosition = inputString(data, "imagePosition", 24) ?? "center";
      if (!ALLOWED_SLIDE_POSITIONS.includes(imagePosition)) imagePosition = "center";
      const sortOrder = Number.isFinite(Number(data.sortOrder)) ? Math.round(Number(data.sortOrder)) : 0;
      const isEnabled = !("isEnabled" in data) || Boolean(data.isEnabled) ? 1 : 0;

      if (id > 0) {
        const updated = await queryOne(
          `UPDATE "pageSlides"
           SET "pageSlug"=$1, "imageUrl"=$2, title=$3, caption=$4, "altText"=$5, "imagePosition"=$6, "sortOrder"=$7, "isEnabled"=$8, "updatedBy"=$9, "updatedAt"=NOW()
           WHERE id=$10 RETURNING *`,
          [pageSlug, imageUrl, title, caption, altText, imagePosition, sortOrder, isEnabled, user.id, id],
        );
        res.json(updated);
      } else {
        const inserted = await queryOne(
          `INSERT INTO "pageSlides" ("pageSlug", "imageUrl", title, caption, "altText", "imagePosition", "sortOrder", "isEnabled", "updatedBy")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
          [pageSlug, imageUrl, title, caption, altText, imagePosition, sortOrder, isEnabled, user.id],
        );
        res.status(201).json(inserted);
      }
    }),
  );

  router.post(
    "/slides/reorder",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const pageSlug = inputString(data, "slug", 80, true)!;
      const slideIds = Array.isArray(data.slideIds) ? data.slideIds : [];
      for (let i = 0; i < slideIds.length; i++) {
        const sid = Number(slideIds[i]);
        if (sid > 0) {
          await query(
            `UPDATE "pageSlides" SET "sortOrder" = $1, "updatedBy" = $2, "updatedAt" = NOW() WHERE id = $3 AND "pageSlug" = $4`,
            [i, user.id, sid, pageSlug],
          );
        }
      }
      res.json(
        await query(`SELECT * FROM "pageSlides" WHERE "pageSlug" = $1 ORDER BY "sortOrder" ASC, id ASC`, [pageSlug]),
      );
    }),
  );

  router.delete(
    "/slides/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      await query(`DELETE FROM "pageSlides" WHERE id = $1`, [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  // ---------- Content ----------
  router.get(
    "/content",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "siteContent" ORDER BY "updatedAt" DESC`));
    }),
  );

  router.post(
    "/content",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const slug = inputString(data, "slug", 120, true)!;
      const title = inputString(data, "title", 255, true)!;
      const summary = inputString(data, "summary", 500);
      const body = inputString(data, "body", 1_000_000, true)!;
      const status = String(data.status ?? "");
      if (status !== "draft" && status !== "published") {
        throw new ApiError(400, "Invalid content status.");
      }

      if ((CMS_PAGE_SLUGS as readonly string[]).includes(slug)) {
        const layout = parseJsonSafe<Record<string, unknown> | null>(body, null);
        if (
          !layout ||
          !Array.isArray(layout.sections) ||
          layout.sections.length > 100 ||
          !cmsTextIsValid(layout, "eyebrow", 120) ||
          !cmsTextIsValid(layout, "heroImageAlt", 255) ||
          !cmsTextIsValid(layout, "heroImage", 2000) ||
          !cmsUrlIsValid(String(layout.heroImage ?? ""))
        ) {
          throw new ApiError(400, "Page content must be a JSON layout with a sections array.");
        }
        for (const section of layout.sections) {
          if (!section || typeof section !== "object" || !["text", "image", "cards", "callout"].includes(String((section as Record<string, unknown>).type ?? ""))) {
            throw new ApiError(400, "Page content contains an unsupported section type.");
          }
          const sec = section as Record<string, unknown>;
          if (
            !cmsTextIsValid(sec, "title", 255) ||
            !cmsTextIsValid(sec, "body", 20000) ||
            !cmsTextIsValid(sec, "imageAlt", 255) ||
            !cmsTextIsValid(sec, "buttonLabel", 120) ||
            !cmsTextIsValid(sec, "imageUrl", 2000) ||
            !cmsTextIsValid(sec, "buttonHref", 2000) ||
            !cmsUrlIsValid(String(sec.imageUrl ?? "")) ||
            !cmsUrlIsValid(String(sec.buttonHref ?? ""))
          ) {
            throw new ApiError(400, "Page section contains invalid text or links.");
          }
          if (sec.items !== undefined) {
            if (!Array.isArray(sec.items) || sec.items.length > 30) {
              throw new ApiError(400, "Card sections may contain at most 30 items.");
            }
            for (const item of sec.items) {
              if (!item || typeof item !== "object") throw new ApiError(400, "Page content contains an invalid card item.");
              const it = item as Record<string, unknown>;
              if (
                !cmsTextIsValid(it, "title", 255, true) ||
                !cmsTextIsValid(it, "body", 10000) ||
                !cmsTextIsValid(it, "imageUrl", 2000) ||
                !cmsTextIsValid(it, "href", 2000) ||
                !cmsUrlIsValid(String(it.imageUrl ?? "")) ||
                !cmsUrlIsValid(String(it.href ?? ""))
              ) {
                throw new ApiError(400, "Page content contains an invalid card item.");
              }
            }
          }
        }
      }

      const row = await queryOne(
        `INSERT INTO "siteContent" (slug, title, summary, body, status, "updatedBy")
         VALUES ($1,$2,$3,$4,$5,$6)
         ON CONFLICT (slug) DO UPDATE SET
           title = EXCLUDED.title, summary = EXCLUDED.summary, body = EXCLUDED.body,
           status = EXCLUDED.status, "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()
         RETURNING *`,
        [slug, title, summary, body, status, user.id],
      );

      if (status === "published") {
        await notifyAdmins("content_publish", "Content published", `${title} published the ${slug} page content.`, "/admin/content");
      }
      res.json(row);
    }),
  );

  router.delete(
    "/content/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      await query(`DELETE FROM "siteContent" WHERE id = $1`, [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  // ---------- Settings ----------
  router.get(
    "/settings",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(`SELECT "settingKey", "settingValue", "updatedBy", "updatedAt" FROM "websiteSettings" ORDER BY "settingKey" ASC`),
      );
    }),
  );

  router.post(
    "/settings",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const settingKey = inputString(data, "settingKey", 100, true)!;
      const settingValue = inputString(data, "settingValue", 50000, true)!;
      if (!/^[a-z][a-z0-9._-]{0,99}$/.test(settingKey)) {
        throw new ApiError(400, "Invalid setting key.");
      }
      if (isSensitiveSettingKey(settingKey)) {
        throw new ApiError(400, "Sensitive credentials must be configured in server-only environment settings.");
      }
      const row = await queryOne(
        `INSERT INTO "websiteSettings" ("settingKey", "settingValue", "updatedBy")
         VALUES ($1,$2,$3)
         ON CONFLICT ("settingKey") DO UPDATE SET
           "settingValue" = EXCLUDED."settingValue", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()
         RETURNING "settingKey", "settingValue", "updatedBy", "updatedAt"`,
        [settingKey, settingValue, user.id],
      );
      res.json(row);
    }),
  );

  router.delete(
    "/settings/:key",
    adminOnly,
    asyncHandler(async (req, res) => {
      const key = String(req.params.key ?? "");
      if (!/^[a-z][a-z0-9._-]{0,99}$/.test(key)) {
        throw new ApiError(400, "Invalid setting key.");
      }
      await query(`DELETE FROM "websiteSettings" WHERE "settingKey" = $1`, [key]);
      res.json({ success: true });
    }),
  );

  // ---------- Navigation ----------
  router.get(
    "/navigation",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "navigationItems" ORDER BY "sortOrder" ASC, id ASC`));
    }),
  );

  router.post(
    "/navigation",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const label = inputString(data, "label", 120, true)!;
      const href = inputString(data, "href", 500, true)!;
      const parentId = data.parentId !== undefined && data.parentId !== "" && data.parentId !== null ? Number(data.parentId) : null;
      const sortOrder = Number.isInteger(Number(data.sortOrder ?? 0)) ? Number(data.sortOrder ?? 0) : 0;
      const isVisible = data.isVisible ? 1 : 0;
      const status = String(data.status ?? "");
      const id = Number(data.id ?? 0) || 0;
      if (!/^(\/(?!\/)[a-zA-Z0-9_\/-]*|https?:\/\/[^\s]+)$/.test(href)) {
        throw new ApiError(400, "Navigation links must be local paths or use http/https.");
      }
      if (sortOrder < 0 || sortOrder > 9999) throw new ApiError(400, "Invalid navigation order.");
      if (status !== "draft" && status !== "published") throw new ApiError(400, "Invalid navigation status.");

      if (parentId !== null) {
        const parent = await queryOne<{ id: number; parentId: number | null }>(
          `SELECT id, "parentId" FROM "navigationItems" WHERE id = $1`,
          [parentId],
        );
        if (!parent || parent.parentId !== null || parentId === id) {
          throw new ApiError(400, "Dropdown items must reference an existing top-level navigation item.");
        }
      }

      if (id > 0) {
        res.json(
          await queryOne(
            `UPDATE "navigationItems" SET label=$1, href=$2, "parentId"=$3, "sortOrder"=$4, "isVisible"=$5, status=$6, "updatedBy"=$7, "updatedAt"=NOW()
             WHERE id=$8 RETURNING *`,
            [label, href, parentId, sortOrder, isVisible, status, user.id, id],
          ),
        );
      } else {
        res.json(
          await queryOne(
            `INSERT INTO "navigationItems" (label, href, "parentId", "sortOrder", "isVisible", status, "updatedBy")
             VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
            [label, href, parentId, sortOrder, isVisible, status, user.id],
          ),
        );
      }
    }),
  );

  router.delete(
    "/navigation/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      await query(`DELETE FROM "navigationItems" WHERE id = $1`, [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  // ---------- Media ----------
  router.get(
    "/media",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "mediaAssets" ORDER BY "createdAt" DESC`));
    }),
  );

  router.post(
    "/media/upload",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const filename = inputString(data, "filename", 255, true)!;
      const mimeType = inputString(data, "mimeType", 120, true)!;
      const altText = inputString(data, "altText", 255);
      const folder = inputString(data, "folder", 120) ?? "general";
      const title = inputString(data, "title", 255);
      const caption = inputString(data, "caption", 2000);
      const assignedPage = inputString(data, "assignedPage", 120);
      const focalPoint = inputString(data, "focalPoint", 60) ?? "center center";
      const base64 = inputString(data, "base64", 14_000_000, true)!;

      const saved = await saveBase64Blob({
        prefix: "",
        filename,
        mimeType,
        size: Number(data.size ?? -1),
        base64,
        allowedMimes: [
          "image/png",
          "image/jpeg",
          "image/webp",
          "image/gif",
          "image/svg+xml",
          "video/mp4",
          "video/webm",
          "application/pdf",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "text/plain",
        ],
      });

      const inserted = await queryOne(
        `INSERT INTO "mediaAssets" (filename, "storageKey", url, "mimeType", size, "altText", folder, title, caption, "assignedPage", "focalPoint", status, "uploadedBy")
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'approved',$12) RETURNING *`,
        [
          saved.originalFilename,
          saved.storageKey,
          saved.url,
          saved.mimeType,
          saved.size,
          altText,
          folder,
          title,
          caption,
          assignedPage,
          focalPoint,
          user.id,
        ],
      );
      res.status(201).json(inserted);
    }),
  );

  router.put(
    "/media/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const sets: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if ("altText" in data) {
        sets.push(`"altText" = $${p++}`);
        params.push(inputString(data, "altText", 255));
      }
      if ("folder" in data) {
        sets.push(`folder = $${p++}`);
        params.push(inputString(data, "folder", 120) ?? "general");
      }
      if ("title" in data) {
        sets.push(`title = $${p++}`);
        params.push(inputString(data, "title", 255));
      }
      if ("caption" in data) {
        sets.push(`caption = $${p++}`);
        params.push(inputString(data, "caption", 2000));
      }
      if ("assignedPage" in data) {
        sets.push(`"assignedPage" = $${p++}`);
        params.push(inputString(data, "assignedPage", 120));
      }
      if ("focalPoint" in data) {
        sets.push(`"focalPoint" = $${p++}`);
        params.push(inputString(data, "focalPoint", 60) ?? "center center");
      }
      if ("status" in data) {
        const st = String(data.status ?? "");
        if (!["pending", "approved", "archived"].includes(st)) throw new ApiError(400, "Invalid media status.");
        sets.push(`status = $${p++}`);
        params.push(st);
      }
      if (sets.length === 0) throw new ApiError(400, "No media fields to update.");
      params.push(id);
      const updated = await queryOne(
        `UPDATE "mediaAssets" SET ${sets.join(", ")} WHERE id = $${p} RETURNING *`,
        params,
      );
      res.json(updated);
    }),
  );

  router.delete(
    "/media/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const mediaId = Number(req.params.id);
      const asset = await queryOne<{ id: number; filename: string; storageKey: string }>(
        `SELECT id, filename, "storageKey" FROM "mediaAssets" WHERE id = $1 LIMIT 1`,
        [mediaId],
      );
      if (!asset) throw new ApiError(404, "Media asset not found.");
      if (asset.storageKey) {
        await query(`DELETE FROM "mediaBlobs" WHERE "storageKey" = $1`, [asset.storageKey]);
      }
      await query(`DELETE FROM "mediaAssets" WHERE id = $1`, [mediaId]);
      await logAdminActivity(actor.id, "deleted_media_asset", "mediaAssets", mediaId, { filename: asset.filename });
      res.json({ success: true });
    }),
  );

  // ---------- Users & Roles ----------
  router.get(
    "/users",
    adminOnly,
    asyncHandler(async (req, res) => {
      const search = String(req.query.search ?? "").trim();
      const role = String(req.query.role ?? "").trim();
      const status = String(req.query.status ?? "").trim();
      const type = String(req.query.type ?? "").trim();
      const limit = queryLimit(req, 50, 200);
      const offset = Math.max(0, Number(req.query.offset ?? 0) || 0);

      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (search) {
        conditions.push(`(u.name ILIKE $${p} OR u.email ILIKE $${p})`);
        params.push(`%${search}%`);
        p++;
      }
      if (role) {
        conditions.push(`u.role = $${p++}`);
        params.push(role);
      }
      if (status) {
        conditions.push(`u.account_status = $${p++}`);
        params.push(status);
      }
      if (type) {
        conditions.push(`u.account_type = $${p++}`);
        params.push(type);
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      params.push(limit, offset);

      const rows = await query<Record<string, unknown>>(
        `SELECT u.id, u.name, u.email, u.role, u.account_status, u.account_type, u."loginMethod", u."createdAt", u."lastSignedIn",
                (SELECT COUNT(*)::int FROM resident_teachers rt WHERE LOWER(rt.email) = LOWER(u.email)) AS is_resident_teacher
         FROM users u
         ${where}
         ORDER BY u."createdAt" DESC LIMIT $${p++} OFFSET $${p}`,
        params,
      );
      res.json(
        rows.map((r) => {
          const out = { ...r };
          if (out.account_type === "public" && Number(out.is_resident_teacher ?? 0) > 0) {
            out.account_type = "resident_teacher";
          }
          delete out.is_resident_teacher;
          return out;
        }),
      );
    }),
  );

  router.get(
    "/users/stats",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const row = await queryOne<Record<string, number>>(`
        SELECT
          (SELECT COUNT(*)::int FROM users) AS "totalUsers",
          (SELECT COUNT(*)::int FROM users WHERE account_status = 'active') AS "activeUsers",
          (SELECT COUNT(*)::int FROM users WHERE account_status = 'inactive') AS "inactiveUsers",
          (SELECT COUNT(*)::int FROM users WHERE role IN ('admin','super_admin')) AS "adminUsers",
          (SELECT COUNT(*)::int FROM users WHERE role = 'editor') AS "editorUsers",
          (SELECT COUNT(*)::int FROM users WHERE role = 'user') AS "publicUsers",
          (SELECT COUNT(*)::int FROM users WHERE account_type = 'resident_teacher') AS "residentTeacherUsers",
          (SELECT COUNT(*)::int FROM users WHERE "createdAt" >= NOW() - INTERVAL '7 days') AS "recentUsers"
      `);
      res.json(row);
    }),
  );

  router.post(
    "/users",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const name = inputString(data, "name", 255, true)!;
      const email = inputString(data, "email", 320, true)!.toLowerCase();
      if (!isValidEmail(email)) throw new ApiError(400, "Valid email required.");
      const password = String(data.password ?? "");
      if (password.length < 8) throw new ApiError(400, "Password must be at least 8 characters.");
      const role = String(data.role ?? "user");
      if (!["user", "coordinator", "mentor", "editor", "admin", "super_admin"].includes(role)) {
        throw new ApiError(400, "Invalid role.");
      }
      if (role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can create another super administrator.");
      }
      const accountType = String(data.account_type ?? "public");
      if (!["public", "resident_teacher", "admin"].includes(accountType)) {
        throw new ApiError(400, "Invalid account type.");
      }
      const accountStatus = String(data.account_status ?? "active");
      if (!["active", "inactive"].includes(accountStatus)) {
        throw new ApiError(400, "Invalid account status.");
      }

      const existing = await queryOne("SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1", [email]);
      if (existing) throw new ApiError(409, "User with this email already exists.");

      const hash = await bcrypt.hash(password, 12);
      const inserted = await queryOne<Record<string, unknown>>(
        `INSERT INTO users (name, email, "passwordHash", role, account_type, account_status, "loginMethod")
         VALUES ($1,$2,$3,$4,$5,$6,'local')
         RETURNING id, name, email, role, account_status, account_type, "loginMethod", "createdAt", "lastSignedIn"`,
        [name, email, hash, role, accountType, accountStatus],
      );
      await logAdminActivity(actor.id, "created_user", "user", Number(inserted!.id), {
        name,
        email,
        role,
        account_type: accountType,
      });
      res.status(201).json(inserted);
    }),
  );

  router.patch(
    "/users/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      if (targetId === actor.id) throw new ApiError(400, "Cannot modify your own account from this endpoint.");
      const target = await queryOne<{ role: string; account_status: string }>(
        "SELECT role, account_status FROM users WHERE id = $1 LIMIT 1",
        [targetId],
      );
      if (!target) throw new ApiError(404, "User not found.");
      if (target.role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can modify a super-administrator account.");
      }

      const data = (req.body ?? {}) as Record<string, unknown>;
      const sets: string[] = [];
      const params: unknown[] = [];
      let p = 1;

      if ("name" in data) {
        sets.push(`name = $${p++}`);
        params.push(inputString(data, "name", 255, true));
      }
      if ("email" in data) {
        const email = inputString(data, "email", 320, true)!.toLowerCase();
        if (!isValidEmail(email)) throw new ApiError(400, "Valid email required.");
        const dup = await queryOne("SELECT id FROM users WHERE LOWER(email) = $1 AND id <> $2 LIMIT 1", [email, targetId]);
        if (dup) throw new ApiError(409, "Email already in use by another account.");
        sets.push(`email = $${p++}`);
        params.push(email);
      }
      if ("role" in data) {
        const role = String(data.role ?? "");
        if (!["user", "coordinator", "mentor", "editor", "admin", "super_admin"].includes(role)) {
          throw new ApiError(400, "Invalid role.");
        }
        if (role === "super_admin" && actor.role !== "super_admin") {
          throw new ApiError(403, "Only a super administrator can assign the super-administrator role.");
        }
        if (target.account_status === "active" && isAdminRole(target.role) && !isAdminRole(role)) {
          const row = await queryOne<{ cnt: number }>(
            "SELECT COUNT(*)::int AS cnt FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'",
          );
          if (Number(row?.cnt ?? 0) <= 1) throw new ApiError(400, "The last active administrator cannot be demoted.");
        }
        sets.push(`role = $${p++}`);
        params.push(role);
      }
      if ("account_status" in data) {
        const st = String(data.account_status ?? "");
        if (st !== "active" && st !== "inactive") throw new ApiError(400, "Invalid account status.");
        if (st === "inactive" && target.account_status === "active" && isAdminRole(target.role)) {
          const row = await queryOne<{ cnt: number }>(
            "SELECT COUNT(*)::int AS cnt FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'",
          );
          if (Number(row?.cnt ?? 0) <= 1) throw new ApiError(400, "The last active administrator cannot be deactivated.");
        }
        sets.push(`account_status = $${p++}`);
        params.push(st);
      }
      if ("account_type" in data) {
        const tp = String(data.account_type ?? "");
        if (!["public", "resident_teacher", "admin"].includes(tp)) throw new ApiError(400, "Invalid account type.");
        sets.push(`account_type = $${p++}`);
        params.push(tp);
      }

      if (sets.length === 0) throw new ApiError(400, "No fields to update.");
      sets.push(`"updatedAt" = NOW()`);
      params.push(targetId);

      const updated = await queryOne(
        `UPDATE users SET ${sets.join(", ")} WHERE id = $${p}
         RETURNING id, name, email, role, account_status, account_type, "loginMethod", "createdAt", "lastSignedIn"`,
        params,
      );
      await logAdminActivity(actor.id, "updated_user", "user", targetId, data);
      res.json(updated);
    }),
  );

  router.patch(
    "/users/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      if (targetId === actor.id) throw new ApiError(400, "Cannot deactivate your own account.");
      const target = await queryOne<{ role: string; account_status: string }>(
        "SELECT role, account_status FROM users WHERE id = $1 LIMIT 1",
        [targetId],
      );
      if (!target) throw new ApiError(404, "User not found.");
      if (target.role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can modify a super-administrator account.");
      }
      const status = String((req.body as Record<string, unknown>)?.account_status ?? "");
      if (status !== "active" && status !== "inactive") throw new ApiError(400, "Invalid account status.");
      if (status === "inactive" && target.account_status === "active" && isAdminRole(target.role)) {
        const row = await queryOne<{ cnt: number }>(
          "SELECT COUNT(*)::int AS cnt FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'",
        );
        if (Number(row?.cnt ?? 0) <= 1) throw new ApiError(400, "The last active administrator cannot be deactivated.");
      }
      await query(`UPDATE users SET account_status = $1, "updatedAt" = NOW() WHERE id = $2`, [status, targetId]);
      await logAdminActivity(actor.id, "status_changed_user", "user", targetId, { account_status: status });
      res.json({ success: true, message: `Account status updated to ${status}.` });
    }),
  );

  router.patch(
    "/users/:id/role",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      const role = String((req.body as Record<string, unknown>)?.role ?? "");
      if (!["user", "coordinator", "mentor", "editor", "admin", "super_admin"].includes(role)) {
        throw new ApiError(400, "Invalid role.");
      }
      if (role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can assign the super-administrator role.");
      }
      const target = await queryOne<{ role: string; account_status: string }>(
        "SELECT role, account_status FROM users WHERE id = $1 LIMIT 1",
        [targetId],
      );
      if (!target) throw new ApiError(404, "User not found.");
      if (target.role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can modify a super-administrator account.");
      }
      if (target.account_status === "active" && isAdminRole(target.role) && !isAdminRole(role)) {
        const row = await queryOne<{ cnt: number }>(
          "SELECT COUNT(*)::int AS cnt FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'",
        );
        if (Number(row?.cnt ?? 0) <= 1) throw new ApiError(400, "The last active administrator cannot be demoted.");
      }
      await query(`UPDATE users SET role = $1, "updatedAt" = NOW() WHERE id = $2`, [role, targetId]);
      await logAdminActivity(actor.id, "role_changed_user", "user", targetId, { role });
      res.json({ success: true });
    }),
  );

  router.delete(
    "/users/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      if (targetId === actor.id) throw new ApiError(400, "Cannot delete your own account.");
      const target = await queryOne<{ role: string; account_status: string; email: string | null }>(
        "SELECT role, account_status, email FROM users WHERE id = $1 LIMIT 1",
        [targetId],
      );
      if (!target) throw new ApiError(404, "User not found.");
      if (target.role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can delete a super-administrator account.");
      }
      if (isAdminRole(target.role) && target.account_status === "active") {
        const row = await queryOne<{ cnt: number }>(
          "SELECT COUNT(*)::int AS cnt FROM users WHERE role IN ('admin','super_admin') AND account_status = 'active'",
        );
        if (Number(row?.cnt ?? 0) <= 1) throw new ApiError(400, "The last active administrator cannot be deleted.");
      }
      await query("DELETE FROM users WHERE id = $1", [targetId]);
      await logAdminActivity(actor.id, "deleted_user", "user", targetId, { email: target.email ?? "unknown" });
      res.json({ success: true });
    }),
  );

  router.post(
    "/users/:id/reset-password",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      const target = await queryOne<{ role: string }>("SELECT role FROM users WHERE id = $1 LIMIT 1", [targetId]);
      if (!target) throw new ApiError(404, "User not found.");
      if (target.role === "super_admin" && actor.role !== "super_admin") {
        throw new ApiError(403, "Only a super administrator can reset a super-administrator password.");
      }
      const password = String((req.body as Record<string, unknown>)?.password ?? "");
      if (password.length < 8) throw new ApiError(400, "Password must be at least 8 characters.");
      const hash = await bcrypt.hash(password, 12);
      await query(
        `UPDATE users SET "passwordHash" = $1, "resetToken" = NULL, "resetTokenExpires" = NULL, "updatedAt" = NOW() WHERE id = $2`,
        [hash, targetId],
      );
      await logAdminActivity(actor.id, "reset_password_user", "user", targetId, {});
      res.json({ success: true, message: "User password updated successfully." });
    }),
  );

  // ---------- Activity Logs, Notifications & Analytics ----------
  router.get(
    "/activity-logs",
    adminOnly,
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 50, 200);
      res.json(
        await query(
          `SELECT al.*, u.name AS "adminName", u.email AS "adminEmail"
           FROM admin_activity_logs al JOIN users u ON al."adminId" = u.id
           ORDER BY al."createdAt" DESC LIMIT $1`,
          [limit],
        ),
      );
    }),
  );

  router.get(
    "/notifications",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const limit = queryLimit(req, 50, 200);
      res.json(
        await query(
          `SELECT id, "userId", type, title, message, link, "readAt", "createdAt"
           FROM notifications WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT $2`,
          [actor.id, limit],
        ),
      );
    }),
  );

  router.patch(
    "/notifications/:id/read",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const targetId = Number(req.params.id);
      const notif = await queryOne<{ id: number; userId: number }>(
        `SELECT id, "userId" FROM notifications WHERE id = $1 LIMIT 1`,
        [targetId],
      );
      if (!notif) throw new ApiError(404, "Notification not found.");
      if (Number(notif.userId) !== actor.id) throw new ApiError(403, "You can only read your own notifications.");
      await query(`UPDATE notifications SET "readAt" = NOW() WHERE id = $1`, [targetId]);
      res.json({ success: true, message: "Notification marked as read." });
    }),
  );

  router.post(
    "/notifications/read-all",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      await query(`UPDATE notifications SET "readAt" = NOW() WHERE "userId" = $1 AND "readAt" IS NULL`, [actor.id]);
      res.json({ success: true, message: "All notifications marked as read." });
    }),
  );

  router.get(
    "/analytics",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const totals = await queryOne<{ totalViews: number; viewsLast7Days: number; trackedPaths: number }>(`
        SELECT COUNT(*)::int AS "totalViews",
               COALESCE(SUM(CASE WHEN "createdAt" >= NOW() - INTERVAL '7 days' THEN 1 ELSE 0 END), 0)::int AS "viewsLast7Days",
               COUNT(DISTINCT path)::int AS "trackedPaths"
        FROM page_views
      `);
      const topPages = await query(
        `SELECT path, COUNT(*)::int AS views FROM page_views GROUP BY path ORDER BY views DESC LIMIT 10`,
      );
      res.json({
        totalViews: Number(totals?.totalViews ?? 0),
        viewsLast7Days: Number(totals?.viewsLast7Days ?? 0),
        trackedPaths: Number(totals?.trackedPaths ?? 0),
        topPages,
      });
    }),
  );

  // ---------- Schools ----------
  router.get(
    "/schools",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const rows = await query<Record<string, unknown>>("SELECT * FROM schools ORDER BY name ASC");
      res.json(rows.map((r) => ({ ...r, galleryImages: parseJsonSafe<string[]>(r.galleryImagesJson, []) })));
    }),
  );

  router.get(
    "/schools/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const row = await queryOne<Record<string, unknown>>("SELECT * FROM schools WHERE id = $1 LIMIT 1", [
        Number(req.params.id),
      ]);
      if (!row) throw new ApiError(404, "School not found.");
      res.json({ ...row, galleryImages: parseJsonSafe<string[]>(row.galleryImagesJson, []) });
    }),
  );

  router.post(
    "/schools",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const name = inputString(data, "name", 255, true)!;
      const district = inputString(data, "district", 120, true)!;
      const sector = inputString(data, "sector", 120);
      const ttc = inputString(data, "ttc", 120);
      const contactInfo = inputString(data, "contactInfo", 255);
      const description = inputString(data, "description", 5000);
      const imageUrl = inputString(data, "imageUrl", 700);
      const galleryImagesJson = Array.isArray(data.galleryImages) ? JSON.stringify(data.galleryImages) : null;
      const latitude = data.latitude !== undefined && data.latitude !== "" && data.latitude !== null ? Number(data.latitude) : null;
      const longitude = data.longitude !== undefined && data.longitude !== "" && data.longitude !== null ? Number(data.longitude) : null;
      const status = String(data.status ?? "published");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid school status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;

      let row: Record<string, unknown> | null = null;
      if (id > 0) {
        row = await queryOne(
          `UPDATE schools
           SET name=$1, district=$2, sector=$3, ttc=$4, "contactInfo"=$5, description=$6, "imageUrl"=$7,
               "galleryImagesJson"=COALESCE($8, "galleryImagesJson"), latitude=$9, longitude=$10, status=$11,
               "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$12 RETURNING *`,
          [name, district, sector, ttc, contactInfo, description, imageUrl, galleryImagesJson, latitude, longitude, status, id],
        );
        await logAdminActivity(actor.id, "updated_school", "schools", id, { name, status });
      } else {
        row = await queryOne(
          `INSERT INTO schools (name, district, sector, ttc, "contactInfo", description, "imageUrl", "galleryImagesJson", latitude, longitude, status, "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,${archivedExpr})
           RETURNING *`,
          [name, district, sector, ttc, contactInfo, description, imageUrl, galleryImagesJson, latitude, longitude, status],
        );
        await logAdminActivity(actor.id, "created_school", "schools", Number(row!.id), { name });
      }
      res.json({ ...row, galleryImages: parseJsonSafe<string[]>(row?.galleryImagesJson, []) });
    }),
  );

  router.patch(
    "/schools/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid school status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const row = await queryOne(
        `UPDATE schools SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW()
         WHERE id = $2 RETURNING *`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_school", "schools", id, { status });
      res.json(row ?? { success: true });
    }),
  );

  router.delete(
    "/schools/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const force = String(req.query.force ?? "") === "1";
      const schoolRow = await queryOne<{ name: string }>("SELECT name FROM schools WHERE id = $1 LIMIT 1", [id]);
      if (!schoolRow) throw new ApiError(404, "School not found.");
      const depRow = await queryOne<{ cnt: number }>(
        `SELECT ((SELECT COUNT(*)::int FROM teachers WHERE "schoolId" = $1) +
                 (SELECT COUNT(*)::int FROM alumni WHERE "schoolId" = $1) +
                 (SELECT COUNT(*)::int FROM resident_teachers WHERE LOWER("modelSchool") = LOWER($2)))::int AS cnt`,
        [id, schoolRow.name],
      );
      const deps = Number(depRow?.cnt ?? 0);
      if (deps > 0 && !force) {
        throw new ApiError(409, `This school is referenced by ${deps} educator/alumni record(s). Archive it instead or confirm forced deletion.`);
      }
      await query("DELETE FROM schools WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_school", "schools", id, { name: schoolRow.name, force });
      res.json({ success: true });
    }),
  );

  // ---------- Teachers ----------
  router.get(
    "/teachers",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT t.*, s.name AS "schoolName" FROM teachers t LEFT JOIN schools s ON s.id = t."schoolId" ORDER BY t."fullName" ASC`,
        ),
      );
    }),
  );

  router.post(
    "/teachers",
    adminOnly,
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const fullName = inputString(data, "fullName", 255, true)!;
      const email = inputString(data, "email", 320);
      const phone = inputString(data, "phone", 64);
      const schoolId = data.schoolId !== undefined && data.schoolId !== "" && data.schoolId !== null ? Number(data.schoolId) : null;
      const bio = inputString(data, "bio", 5000);
      const photoUrl = inputString(data, "photoUrl", 700);
      const status = String(data.status ?? "pending");
      if (!["pending", "approved", "inactive"].includes(status)) throw new ApiError(400, "Invalid teacher status.");
      const id = Number(data.id ?? 0) || 0;
      let rowId = id;
      if (id > 0) {
        await query(
          `UPDATE teachers SET "fullName"=$1, email=$2, phone=$3, "schoolId"=$4, bio=$5, "photoUrl"=$6, status=$7, "updatedAt"=NOW() WHERE id=$8`,
          [fullName, email, phone, schoolId, bio, photoUrl, status, id],
        );
      } else {
        const ins = await queryOne<{ id: number }>(
          `INSERT INTO teachers ("fullName", email, phone, "schoolId", bio, "photoUrl", status) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [fullName, email, phone, schoolId, bio, photoUrl, status],
        );
        rowId = Number(ins!.id);
      }
      res.json(
        await queryOne(
          `SELECT t.*, s.name AS "schoolName" FROM teachers t LEFT JOIN schools s ON s.id = t."schoolId" WHERE t.id = $1`,
          [rowId],
        ),
      );
    }),
  );

  router.delete(
    "/teachers/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      await query("DELETE FROM teachers WHERE id = $1", [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  // ---------- Alumni ----------
  router.get(
    "/alumni",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT a.*, s.name AS "schoolName" FROM alumni a LEFT JOIN schools s ON s.id = a."schoolId" ORDER BY a."fullName" ASC`,
        ),
      );
    }),
  );

  router.post(
    "/alumni",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const fullName = inputString(data, "fullName", 255, true)!;
      const email = inputString(data, "email", 320);
      const phone = inputString(data, "phone", 64);
      const graduationYear = data.graduationYear !== undefined && data.graduationYear !== "" && data.graduationYear !== null ? Number(data.graduationYear) : null;
      const cohort = inputString(data, "cohort", 80);
      const position = inputString(data, "position", 255);
      const schoolId = data.schoolId !== undefined && data.schoolId !== "" && data.schoolId !== null ? Number(data.schoolId) : null;
      const bio = inputString(data, "bio", 5000);
      const photoUrl = inputString(data, "photoUrl", 700);
      const status = String(data.status ?? "pending");
      if (!["pending", "approved", "rejected", "archived"].includes(status)) throw new ApiError(400, "Invalid alumni status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      let rowId = id;
      if (id > 0) {
        await query(
          `UPDATE alumni SET "fullName"=$1, email=$2, phone=$3, "graduationYear"=$4, cohort=$5, position=$6, "schoolId"=$7, bio=$8, "photoUrl"=$9, status=$10,
                            "archivedAt"=${archivedExpr}, "updatedAt"=NOW() WHERE id=$11`,
          [fullName, email, phone, graduationYear, cohort, position, schoolId, bio, photoUrl, status, id],
        );
        await logAdminActivity(actor.id, "updated_alumni", "alumni", id, { fullName, status });
      } else {
        const ins = await queryOne<{ id: number }>(
          `INSERT INTO alumni ("fullName", email, phone, "graduationYear", cohort, position, "schoolId", bio, "photoUrl", status, "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,${archivedExpr}) RETURNING id`,
          [fullName, email, phone, graduationYear, cohort, position, schoolId, bio, photoUrl, status],
        );
        rowId = Number(ins!.id);
        await logAdminActivity(actor.id, "created_alumni", "alumni", rowId, { fullName });
      }
      res.json(
        await queryOne(
          `SELECT a.*, s.name AS "schoolName" FROM alumni a LEFT JOIN schools s ON s.id = a."schoolId" WHERE a.id = $1`,
          [rowId],
        ),
      );
    }),
  );

  router.patch(
    "/alumni/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["pending", "approved", "rejected", "archived"].includes(status)) throw new ApiError(400, "Invalid alumni status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      await query(
        `UPDATE alumni SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW() WHERE id = $2`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_alumni", "alumni", id, { status });
      res.json({ success: true, status });
    }),
  );

  router.delete(
    "/alumni/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM alumni WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_alumni", "alumni", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- News ----------
  router.get(
    "/news",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "newsArticles" ORDER BY COALESCE("publishedAt", "createdAt") DESC`));
    }),
  );

  router.post(
    "/news",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const slug = inputString(data, "slug", 120, true)!;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 80, true)!;
      const excerpt = inputString(data, "excerpt", 1000);
      const body = inputString(data, "body", 100_000, true)!;
      const imageUrl = inputString(data, "imageUrl", 700);
      const sourceName = inputString(data, "sourceName", 160);
      const sourceUrl = inputString(data, "sourceUrl", 700);
      const status = String(data.status ?? "draft");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid news status.");
      const publishedAt = status === "published" ? new Date().toISOString() : null;
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      if (id > 0) {
        const updated = await queryOne(
          `UPDATE "newsArticles"
           SET slug=$1, title=$2, category=$3, excerpt=$4, body=$5, "imageUrl"=$6, "sourceName"=$7, "sourceUrl"=$8,
               status=$9, "publishedAt"=COALESCE("publishedAt", $10),
               "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$11 RETURNING *`,
          [slug, title, category, excerpt, body, imageUrl, sourceName, sourceUrl, status, publishedAt, id],
        );
        await logAdminActivity(user.id, "updated_news", "newsArticles", id, { title, status });
        res.json(updated);
      } else {
        const inserted = await queryOne(
          `INSERT INTO "newsArticles" (slug, title, category, excerpt, body, "imageUrl", "sourceName", "sourceUrl", status, "publishedAt", "archivedAt", "createdBy")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,${archivedExpr},$11)
           RETURNING *`,
          [slug, title, category, excerpt, body, imageUrl, sourceName, sourceUrl, status, publishedAt, user.id],
        );
        await logAdminActivity(user.id, "created_news", "newsArticles", Number(inserted!.id), { title });
        res.json(inserted);
      }
    }),
  );

  router.patch(
    "/news/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid news status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const pubExpr = status === "published" ? `COALESCE("publishedAt", NOW())` : `"publishedAt"`;
      await query(
        `UPDATE "newsArticles"
         SET status = $1, "archivedAt" = ${archivedExpr},
             "publishedAt" = ${pubExpr},
             "updatedAt" = NOW()
         WHERE id = $2`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_news", "newsArticles", id, { status });
      res.json({ success: true, status });
    }),
  );

  router.delete(
    "/news/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query(`DELETE FROM "newsArticles" WHERE id = $1`, [id]);
      await logAdminActivity(actor.id, "deleted_news", "newsArticles", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Gallery Albums & Gallery Items ----------
  router.get(
    "/gallery-albums",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT ga.*, (SELECT COUNT(*)::int FROM "galleryItems" gi WHERE gi."albumSlug" = ga.slug) AS "photoCount"
           FROM "galleryAlbums" ga ORDER BY ga."displayOrder" ASC, ga.id ASC`,
        ),
      );
    }),
  );

  router.post(
    "/gallery-albums",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const slug = inputString(data, "slug", 120, true)!;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 120);
      const location = inputString(data, "location", 255);
      const eventDate = inputString(data, "eventDate", 120);
      const description = inputString(data, "description", 5000);
      const coverImageUrl = inputString(data, "coverImageUrl", 700);
      const videoUrl = inputString(data, "videoUrl", 700);
      const credit = inputString(data, "credit", 255);
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "published");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid album status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      let row: Record<string, unknown> | null = null;
      if (id > 0) {
        row = await queryOne(
          `UPDATE "galleryAlbums"
           SET slug=$1, title=$2, category=$3, location=$4, "eventDate"=$5, description=$6, "coverImageUrl"=$7, "videoUrl"=$8, credit=$9,
               "displayOrder"=$10, status=$11, "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$12 RETURNING *`,
          [slug, title, category, location, eventDate, description, coverImageUrl, videoUrl, credit, displayOrder, status, id],
        );
      } else {
        row = await queryOne(
          `INSERT INTO "galleryAlbums" (slug, title, category, location, "eventDate", description, "coverImageUrl", "videoUrl", credit, "displayOrder", status, "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,${archivedExpr}) RETURNING *`,
          [slug, title, category, location, eventDate, description, coverImageUrl, videoUrl, credit, displayOrder, status],
        );
      }
      await logAdminActivity(actor.id, "saved_gallery_album", "galleryAlbums", Number(row!.id), { title, status });
      res.json(row);
    }),
  );

  router.patch(
    "/gallery-albums/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid album status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      await query(
        `UPDATE "galleryAlbums" SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW() WHERE id = $2`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_gallery_album", "galleryAlbums", id, { status });
      res.json({ success: true, status });
    }),
  );

  router.delete(
    "/gallery-albums/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query(`DELETE FROM "galleryAlbums" WHERE id = $1`, [id]);
      await logAdminActivity(actor.id, "deleted_gallery_album", "galleryAlbums", id, {});
      res.json({ success: true });
    }),
  );

  router.get(
    "/gallery",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "galleryItems" ORDER BY "displayOrder" ASC, "createdAt" DESC`));
    }),
  );

  router.post(
    "/gallery",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const title = inputString(data, "title", 255, true)!;
      const caption = inputString(data, "caption", 1000);
      const url = inputString(data, "url", 700, true)!;
      const mediaType = String(data.mediaType ?? "image");
      if (mediaType !== "image" && mediaType !== "video") throw new ApiError(400, "Invalid media type.");
      const category = inputString(data, "category", 80);
      const albumSlug = inputString(data, "albumSlug", 120);
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "approved");
      if (!["pending", "approved", "archived"].includes(status)) throw new ApiError(400, "Invalid gallery status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      let row: Record<string, unknown> | null = null;
      if (id > 0) {
        row = await queryOne(
          `UPDATE "galleryItems"
           SET title=$1, caption=$2, url=$3, "mediaType"=$4, category=$5, "albumSlug"=$6, "displayOrder"=$7, status=$8,
               "archivedAt"=${archivedExpr}
           WHERE id=$9 RETURNING *`,
          [title, caption, url, mediaType, category, albumSlug, displayOrder, status, id],
        );
      } else {
        row = await queryOne(
          `INSERT INTO "galleryItems" (title, caption, url, "mediaType", category, "albumSlug", "displayOrder", status, "archivedAt", "createdBy")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,${archivedExpr},$9) RETURNING *`,
          [title, caption, url, mediaType, category, albumSlug, displayOrder, status, user.id],
        );
      }
      await logAdminActivity(user.id, "saved_gallery_item", "galleryItems", Number(row!.id), { title, status });
      res.json(row);
    }),
  );

  router.patch(
    "/gallery/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["pending", "approved", "archived"].includes(status)) throw new ApiError(400, "Invalid gallery status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      await query(
        `UPDATE "galleryItems" SET status = $1, "archivedAt" = ${archivedExpr} WHERE id = $2`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_gallery", "galleryItems", id, { status });
      res.json({ success: true, status });
    }),
  );

  router.post(
    "/gallery/reorder",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const itemIds = Array.isArray((req.body as Record<string, unknown>)?.itemIds)
        ? ((req.body as Record<string, unknown>).itemIds as unknown[])
        : [];
      for (let i = 0; i < itemIds.length; i++) {
        const gid = Number(itemIds[i]);
        if (gid > 0) await query(`UPDATE "galleryItems" SET "displayOrder" = $1 WHERE id = $2`, [i, gid]);
      }
      await logAdminActivity(actor.id, "reordered_gallery", "galleryItems", null, { count: itemIds.length });
      res.json(await query(`SELECT * FROM "galleryItems" ORDER BY "displayOrder" ASC, "createdAt" DESC`));
    }),
  );

  router.delete(
    "/gallery/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query(`DELETE FROM "galleryItems" WHERE id = $1`, [id]);
      await logAdminActivity(actor.id, "deleted_gallery_item", "galleryItems", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Partners ----------
  router.get(
    "/partners",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM partners ORDER BY "displayOrder" ASC, name ASC`));
    }),
  );

  router.get(
    "/partners/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const row = await queryOne("SELECT * FROM partners WHERE id = $1 LIMIT 1", [Number(req.params.id)]);
      if (!row) throw new ApiError(404, "Partner not found.");
      res.json(row);
    }),
  );

  router.post(
    "/partners",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const name = inputString(data, "name", 255, true)!;
      const shortName = inputString(data, "shortName", 80, true)!;
      const role = inputString(data, "role", 255, true)!;
      const category = inputString(data, "category", 80) || "Institutional Partner";
      const description = inputString(data, "description", 5000);
      const logoUrl = inputString(data, "logoUrl", 700);
      const websiteUrl = inputString(data, "websiteUrl", 700);
      const contactEmail = inputString(data, "contactEmail", 320);
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "published");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid partner status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      if (id > 0) {
        const updated = await queryOne(
          `UPDATE partners
           SET name=$1, "shortName"=$2, role=$3, category=$4, description=$5, "logoUrl"=$6, "websiteUrl"=$7, "contactEmail"=$8,
               "displayOrder"=$9, status=$10, "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$11 RETURNING *`,
          [name, shortName, role, category, description, logoUrl, websiteUrl, contactEmail, displayOrder, status, id],
        );
        await logAdminActivity(actor.id, "updated_partner", "partners", id, { name, status });
        res.json(updated);
      } else {
        const inserted = await queryOne(
          `INSERT INTO partners (name, "shortName", role, category, description, "logoUrl", "websiteUrl", "contactEmail", "displayOrder", status, "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,${archivedExpr}) RETURNING *`,
          [name, shortName, role, category, description, logoUrl, websiteUrl, contactEmail, displayOrder, status],
        );
        await logAdminActivity(actor.id, "created_partner", "partners", Number(inserted!.id), { name });
        res.json(inserted);
      }
    }),
  );

  router.patch(
    "/partners/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid partner status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const updated = await queryOne(
        `UPDATE partners SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW()
         WHERE id = $2 RETURNING *`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_partner", "partners", id, { status });
      res.json(updated ?? { success: true });
    }),
  );

  router.delete(
    "/partners/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query("DELETE FROM partners WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_partner", "partners", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Resources ----------
  router.get(
    "/resources",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM resources ORDER BY "displayOrder" ASC, title ASC`));
    }),
  );

  router.get(
    "/resources/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const row = await queryOne("SELECT * FROM resources WHERE id = $1 LIMIT 1", [Number(req.params.id)]);
      if (!row) throw new ApiError(404, "Resource not found.");
      res.json(row);
    }),
  );

  router.post(
    "/resources",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 120, true)!;
      const fileType = inputString(data, "fileType", 40) || "Guide";
      const description = inputString(data, "description", 5000);
      const fileLabel = inputString(data, "fileLabel", 120);
      const fileUrl = inputString(data, "fileUrl", 700, true)!;
      const accessLevel = String(data.accessLevel ?? "public");
      if (accessLevel !== "public" && accessLevel !== "residents_only") {
        throw new ApiError(400, "Invalid access level.");
      }
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "published");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid resource status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      if (id > 0) {
        const updated = await queryOne(
          `UPDATE resources
           SET title=$1, category=$2, "fileType"=$3, description=$4, "fileLabel"=$5, "fileUrl"=$6, "accessLevel"=$7,
               "displayOrder"=$8, status=$9, "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$10 RETURNING *`,
          [title, category, fileType, description, fileLabel, fileUrl, accessLevel, displayOrder, status, id],
        );
        await logAdminActivity(actor.id, "updated_resource", "resources", id, { title, status });
        res.json(updated);
      } else {
        const inserted = await queryOne(
          `INSERT INTO resources (title, category, "fileType", description, "fileLabel", "fileUrl", "accessLevel", "displayOrder", status, "archivedAt", "uploadedBy")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,${archivedExpr},$10) RETURNING *`,
          [title, category, fileType, description, fileLabel, fileUrl, accessLevel, displayOrder, status, actor.id],
        );
        await logAdminActivity(actor.id, "created_resource", "resources", Number(inserted!.id), { title });
        res.json(inserted);
      }
    }),
  );

  router.patch(
    "/resources/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid resource status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const updated = await queryOne(
        `UPDATE resources SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW()
         WHERE id = $2 RETURNING *`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_resource", "resources", id, { status });
      res.json(updated ?? { success: true });
    }),
  );

  router.delete(
    "/resources/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query("DELETE FROM resources WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_resource", "resources", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Impact ----------
  router.get(
    "/impact",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "impactRecords" ORDER BY "displayOrder" ASC, id ASC`));
    }),
  );

  router.get(
    "/impact/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const row = await queryOne(`SELECT * FROM "impactRecords" WHERE id = $1 LIMIT 1`, [Number(req.params.id)]);
      if (!row) throw new ApiError(404, "Impact record not found.");
      res.json(row);
    }),
  );

  router.post(
    "/impact",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 100) || "Programme Milestone";
      const metricValue = inputString(data, "metricValue", 80);
      const metricLabel = inputString(data, "metricLabel", 160);
      const description = inputString(data, "description", 5000, true)!;
      const period = inputString(data, "period", 80);
      const sourceNote = inputString(data, "sourceNote", 255);
      const imageUrl = inputString(data, "imageUrl", 700);
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "published");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid impact status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const id = Number(data.id ?? 0) || 0;
      if (id > 0) {
        const updated = await queryOne(
          `UPDATE "impactRecords"
           SET title=$1, category=$2, "metricValue"=$3, "metricLabel"=$4, description=$5, period=$6, "sourceNote"=$7, "imageUrl"=$8,
               "displayOrder"=$9, status=$10, "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$11 RETURNING *`,
          [title, category, metricValue, metricLabel, description, period, sourceNote, imageUrl, displayOrder, status, id],
        );
        await logAdminActivity(actor.id, "updated_impact", "impactRecords", id, { title, status });
        res.json(updated);
      } else {
        const inserted = await queryOne(
          `INSERT INTO "impactRecords" (title, category, "metricValue", "metricLabel", description, period, "sourceNote", "imageUrl", "displayOrder", status, "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,${archivedExpr}) RETURNING *`,
          [title, category, metricValue, metricLabel, description, period, sourceNote, imageUrl, displayOrder, status],
        );
        await logAdminActivity(actor.id, "created_impact", "impactRecords", Number(inserted!.id), { title });
        res.json(inserted);
      }
    }),
  );

  router.patch(
    "/impact/:id/status",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "published", "archived"].includes(status)) throw new ApiError(400, "Invalid impact status.");
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const updated = await queryOne(
        `UPDATE "impactRecords" SET status = $1, "archivedAt" = ${archivedExpr}, "updatedAt" = NOW()
         WHERE id = $2 RETURNING *`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_impact", "impactRecords", id, { status });
      res.json(updated ?? { success: true });
    }),
  );

  router.delete(
    "/impact/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const id = Number(req.params.id);
      await query(`DELETE FROM "impactRecords" WHERE id = $1`, [id]);
      await logAdminActivity(actor.id, "deleted_impact", "impactRecords", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Legacy Best Practices ----------
  router.get(
    "/best-practices",
    editorOrAdmin,
    asyncHandler(async (_req, res) => {
      res.json(await query(`SELECT * FROM "bestPractices" ORDER BY "updatedAt" DESC`));
    }),
  );

  router.post(
    "/best-practices",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 80, true)!;
      const summary = inputString(data, "summary", 1000);
      const body = inputString(data, "body", 100_000, true)!;
      const documentUrl = inputString(data, "documentUrl", 700);
      const imageUrl = inputString(data, "imageUrl", 700);
      const status = String(data.status ?? "draft");
      if (status !== "draft" && status !== "published") throw new ApiError(400, "Invalid practice status.");
      const id = Number(data.id ?? 0) || 0;
      if (id > 0) {
        res.json(
          await queryOne(
            `UPDATE "bestPractices" SET title=$1, category=$2, summary=$3, body=$4, "documentUrl"=$5, "imageUrl"=$6, status=$7, "updatedAt"=NOW() WHERE id=$8 RETURNING *`,
            [title, category, summary, body, documentUrl, imageUrl, status, id],
          ),
        );
      } else {
        res.json(
          await queryOne(
            `INSERT INTO "bestPractices" (title, category, summary, body, "documentUrl", "imageUrl", status) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
            [title, category, summary, body, documentUrl, imageUrl, status],
          ),
        );
      }
    }),
  );

  router.delete(
    "/best-practices/:id",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      await query(`DELETE FROM "bestPractices" WHERE id = $1`, [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  // ---------- Coordinators & Mentors ----------
  const registerTeamCrud = (basePath: string, table: "coordinators" | "mentors", defaultStatus: "published" | "draft") => {
    const validTeamStatuses = ["draft", "pending_review", "approved", "published", "unpublished", "archived"];

    router.get(
      basePath,
      adminOnly,
      asyncHandler(async (_req, res) => {
        res.json(
          await query(
            `SELECT t.*,
                    u.email AS "accountEmail",
                    u.account_status AS "accountStatus",
                    u.role AS "accountRole"
             FROM ${table} t
             LEFT JOIN users u ON u.id = t."userId"
             ORDER BY t."displayOrder" ASC, t."fullName" ASC`,
          ),
        );
      }),
    );

    router.post(
      basePath,
      adminOnly,
      asyncHandler(async (req, res) => {
        const actor = await requireAdmin(req);
        const data = (req.body ?? {}) as Record<string, unknown>;
        const fullName = inputString(data, "fullName", 255, true)!;
        const organization = inputString(data, "organization", 255, true)!;
        const position = inputString(data, "position", 180);
        const district = inputString(data, "district", 180);
        const schoolName = inputString(data, "schoolName", 255);
        const email = inputString(data, "email", 320);
        const phone = inputString(data, "phone", 64);
        const photoUrl = inputString(data, "photoUrl", 700);
        const bio = inputString(data, "bio", 5000);
        const responsibilities = inputString(data, "responsibilities", 5000);
        const expertise = inputString(data, "expertise", 2000);
        const achievements = inputString(data, "achievements", 3000);
        const appointmentPeriod = inputString(data, "appointmentPeriod", 160);
        const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
        const isVisible = data.isVisible === false || data.isVisible === 0 || data.isVisible === "0" ? 0 : 1;
        const status = String(data.status ?? defaultStatus);
        if (!validTeamStatuses.includes(status)) throw new ApiError(400, "Invalid status.");
        const id = Number(data.id ?? 0) || 0;
        if (id > 0) {
          const updated = await queryOne(
            `UPDATE ${table}
             SET "fullName"=$1, organization=$2, position=$3, district=$4, "schoolName"=$5,
                 email=$6, phone=$7, "photoUrl"=$8, bio=$9, responsibilities=$10,
                 expertise=$11, achievements=$12, "appointmentPeriod"=$13,
                 "displayOrder"=$14, "isVisible"=$15, status=$16, "updatedAt"=NOW()
             WHERE id=$17 RETURNING *`,
            [
              fullName,
              organization,
              position,
              district,
              schoolName,
              email,
              phone,
              photoUrl,
              bio,
              responsibilities,
              expertise,
              achievements,
              appointmentPeriod,
              displayOrder,
              isVisible,
              status,
              id,
            ],
          );
          await logAdminActivity(actor.id, "update", table, id, { fullName, status });
          res.json(updated);
        } else {
          const inserted = await queryOne<{ id: number }>(
            `INSERT INTO ${table} ("fullName", organization, position, district, "schoolName", email, phone, "photoUrl", bio, responsibilities, expertise, achievements, "appointmentPeriod", "displayOrder", "isVisible", status)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) RETURNING *`,
            [
              fullName,
              organization,
              position,
              district,
              schoolName,
              email,
              phone,
              photoUrl,
              bio,
              responsibilities,
              expertise,
              achievements,
              appointmentPeriod,
              displayOrder,
              isVisible,
              status,
            ],
          );
          await logAdminActivity(actor.id, "create", table, inserted?.id ?? null, { fullName, status });
          res.json(inserted);
        }
      }),
    );

    router.patch(
      `${basePath}/:id/status`,
      adminOnly,
      asyncHandler(async (req, res) => {
        const actor = await requireAdmin(req);
        const id = Number(req.params.id);
        const status = String((req.body as Record<string, unknown>)?.status ?? "");
        if (!validTeamStatuses.includes(status)) throw new ApiError(400, "Invalid status.");
        const isVisibleExpr = status === "published" ? `1` : status === "unpublished" || status === "archived" ? `0` : `"isVisible"`;
        const updated = await queryOne(
          `UPDATE ${table} SET status=$1, "isVisible"=${isVisibleExpr}, "updatedAt"=NOW() WHERE id=$2 RETURNING *`,
          [status, id],
        );
        if (!updated) throw new ApiError(404, "Record not found.");
        await logAdminActivity(actor.id, "status_change", table, id, { status });
        res.json(updated);
      }),
    );

    router.delete(
      `${basePath}/:id`,
      adminOnly,
      asyncHandler(async (req, res) => {
        const actor = await requireAdmin(req);
        const id = Number(req.params.id);
        await query(`DELETE FROM ${table} WHERE id = $1`, [id]);
        await logAdminActivity(actor.id, "delete", table, id);
        res.json({ success: true });
      }),
    );
  };

  registerTeamCrud("/coordinators", "coordinators", "published");
  registerTeamCrud("/mentors", "mentors", "draft");

  return router;
}
