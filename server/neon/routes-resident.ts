import { Router } from "express";
import { query, queryOne } from "./db.js";
import {
  ApiError,
  asyncHandler,
  cmsUrlIsValid,
  currentUser,
  inputString,
  notifyAdmins,
  parseJsonSafe,
  requireApprovedResident,
  saveBase64Blob,
  userPortalSummary,
} from "./helpers.js";

function enrichResidentPrivate(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {
    ...row,
    supportingDocs: parseJsonSafe<unknown[]>(row.supportingDocsJson, []),
    pendingProfileChanges: parseJsonSafe<Record<string, unknown> | null>(row.pendingProfileChangesJson, null),
    publicFields: parseJsonSafe<Record<string, unknown> | null>(row.publicFieldsJson, null),
  };
  delete out.supportingDocsJson;
  delete out.pendingProfileChangesJson;
  delete out.publicFieldsJson;
  return out;
}

export function createResidentPortalRouter(): Router {
  const router = Router();

  router.get(
    "/access-status",
    asyncHandler(async (req, res) => {
      const user = await currentUser(req, false);
      if (!user) {
        res.json({ authenticated: false, canAccessPortal: false, status: "unauthenticated" });
        return;
      }
      const summary = await userPortalSummary(user);
      if (!summary) {
        res.json({ authenticated: true, canAccessPortal: false, status: "not_registered" });
        return;
      }
      const canAccess = summary.status === "approved" || summary.status === "published";
      res.json({
        authenticated: true,
        canAccessPortal: canAccess,
        status: summary.status,
        residentId: summary.id,
        fullName: summary.fullName,
        modelSchool: summary.modelSchool,
        cohort: summary.cohort,
        photoUrl: summary.photoUrl,
        rejectionReason: summary.rejectionReason,
        infoRequestNote: summary.infoRequestNote,
        pendingProfileChanges: summary.pendingProfileChanges,
      });
    }),
  );

  router.get(
    "/dashboard",
    asyncHandler(async (req, res) => {
      const { user, resident } = await requireApprovedResident(req);
      const residentId = Number(resident.id);

      const countsRow = await queryOne<Record<string, number>>(
        `SELECT
           COUNT(*)::int AS "totalPractices",
           COALESCE(SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END), 0)::int AS "draftPractices",
           COALESCE(SUM(CASE WHEN status = 'pending_review' THEN 1 ELSE 0 END), 0)::int AS "pendingPractices",
           COALESCE(SUM(CASE WHEN status = 'changes_requested' THEN 1 ELSE 0 END), 0)::int AS "changesRequestedPractices",
           COALESCE(SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END), 0)::int AS "publishedPractices"
         FROM resident_best_practices WHERE "teacherId" = $1`,
        [residentId],
      );

      const unreadRow = await queryOne<{ cnt: number }>(
        `SELECT COUNT(*)::int AS cnt FROM notifications WHERE "userId" = $1 AND "readAt" IS NULL`,
        [user.id],
      );

      const stats = {
        totalPractices: Number(countsRow?.totalPractices ?? 0),
        draftPractices: Number(countsRow?.draftPractices ?? 0),
        pendingPractices: Number(countsRow?.pendingPractices ?? 0),
        changesRequestedPractices: Number(countsRow?.changesRequestedPractices ?? 0),
        publishedPractices: Number(countsRow?.publishedPractices ?? 0),
        unreadNotifications: Number(unreadRow?.cnt ?? 0),
      };

      const myPractices = await query(
        `SELECT * FROM resident_best_practices WHERE "teacherId" = $1 ORDER BY "updatedAt" DESC LIMIT 10`,
        [residentId],
      );

      const recentPublished = await query(
        `SELECT rbp.id, rbp.title, rbp.category, rbp.subject, rbp."educationLevel",
                COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "resolvedSchool",
                rt."fullName" AS "teacherName", rbp."publishedAt"
         FROM resident_best_practices rbp
         LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         WHERE rbp.status = 'published'
         ORDER BY COALESCE(rbp."publishedAt", rbp."updatedAt") DESC LIMIT 6`,
      );

      const notifications = await query(
        `SELECT * FROM notifications WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 12`,
        [user.id],
      );

      res.json({
        resident: enrichResidentPrivate(resident),
        stats,
        myPractices,
        recentPublished,
        notifications,
      });
    }),
  );

  router.get(
    "/profile",
    asyncHandler(async (req, res) => {
      const { resident } = await requireApprovedResident(req);
      res.json(enrichResidentPrivate(resident));
    }),
  );

  router.put(
    "/profile",
    asyncHandler(async (req, res) => {
      const { resident } = await requireApprovedResident(req);
      const residentId = Number(resident.id);
      const data = (req.body ?? {}) as Record<string, unknown>;

      const pickStr = (key: string, max: number) => {
        if (!(key in data)) return resident[key] ?? null;
        const s = String(data[key] ?? "").trim().slice(0, max);
        return s || null;
      };

      const phone = pickStr("phone", 64);
      const district = pickStr("district", 120);
      const sector = pickStr("sector", 120);
      const position = pickStr("position", 255);
      const subjects = pickStr("subjects", 5000);
      const skills = pickStr("skills", 5000);
      const contributions = pickStr("contributions", 5000);
      const bio = pickStr("bio", 5000);
      const teachingExperience = pickStr("teachingExperience", 120);
      const qualifications = pickStr("qualifications", 4000);
      const photoUrl = pickStr("photoUrl", 700) as string | null;
      if (photoUrl && !cmsUrlIsValid(photoUrl)) {
        throw new ApiError(400, "Invalid photo URL.");
      }

      const supportingDocsJson = Array.isArray(data.supportingDocs)
        ? JSON.stringify(data.supportingDocs)
        : (resident.supportingDocsJson as string | null) ?? null;

      const publicConsent =
        "publicConsent" in data ? (data.publicConsent ? 1 : 0) : Number(resident.publicConsent ?? 1);

      let publicFieldsJson = (resident.publicFieldsJson as string | null) ?? null;
      if (data.publicFields && typeof data.publicFields === "object" && !Array.isArray(data.publicFields)) {
        const pf = data.publicFields as Record<string, unknown>;
        publicFieldsJson = JSON.stringify({
          showEmail: Boolean(pf.showEmail),
          showPhone: Boolean(pf.showPhone),
          showPhoto: !("showPhoto" in pf) || Boolean(pf.showPhoto),
          showBio: !("showBio" in pf) || Boolean(pf.showBio),
          showSchool: !("showSchool" in pf) || Boolean(pf.showSchool),
        });
      }

      const requestedChanges: Record<string, string> = {};
      const reqSchool = String(data.requestedModelSchool ?? "").trim();
      if (reqSchool && reqSchool !== String(resident.modelSchool ?? "")) {
        requestedChanges.modelSchool = reqSchool.slice(0, 255);
      }
      const reqCohort = String(data.requestedCohort ?? "").trim();
      if (reqCohort && reqCohort !== String(resident.cohort ?? "")) {
        requestedChanges.cohort = reqCohort.slice(0, 80);
      }
      const pendingChangesJson =
        Object.keys(requestedChanges).length > 0
          ? JSON.stringify(requestedChanges)
          : ((resident.pendingProfileChangesJson as string | null) ?? null);

      const updated = await queryOne<Record<string, unknown>>(
        `UPDATE resident_teachers
         SET phone = $1, district = $2, sector = $3, position = $4, subjects = $5, skills = $6,
             contributions = $7, bio = $8, "teachingExperience" = $9, qualifications = $10,
             "photoUrl" = $11, "supportingDocsJson" = $12, "pendingProfileChangesJson" = $13,
             "publicConsent" = $14, "publicFieldsJson" = $15, "updatedAt" = NOW()
         WHERE id = $16
         RETURNING *`,
        [
          phone,
          district,
          sector,
          position,
          subjects,
          skills,
          contributions,
          bio,
          teachingExperience,
          qualifications,
          photoUrl,
          supportingDocsJson,
          pendingChangesJson,
          publicConsent,
          publicFieldsJson,
          residentId,
        ],
      );

      if (Object.keys(requestedChanges).length > 0) {
        await notifyAdmins(
          "resident_profile_change_request",
          "Resident school/cohort change request",
          `${String(resident.fullName ?? "A resident")} requested updates to school/cohort details.`,
          "/admin",
        );
      }

      res.json(enrichResidentPrivate(updated!));
    }),
  );

  router.post(
    "/upload",
    asyncHandler(async (req, res) => {
      const { user } = await requireApprovedResident(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const filename = inputString(data, "filename", 255, true)!;
      const mimeType = inputString(data, "mimeType", 120, true)!;
      const altText = inputString(data, "altText", 255);
      const base64 = inputString(data, "base64", 14_000_000, true)!;

      const saved = await saveBase64Blob({
        prefix: "res_",
        filename,
        mimeType,
        size: Number(data.size ?? -1),
        base64,
        allowedMimes: [
          "image/png",
          "image/jpeg",
          "image/webp",
          "image/gif",
          "application/pdf",
          "application/msword",
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          "application/vnd.ms-powerpoint",
          "application/vnd.openxmlformats-officedocument.presentationml.presentation",
          "text/plain",
        ],
      });

      const inserted = await queryOne<{ id: number }>(
        `INSERT INTO "mediaAssets" (filename, "storageKey", url, "mimeType", size, "altText", status, "uploadedBy")
         VALUES ($1, $2, $3, $4, $5, $6, 'approved', $7) RETURNING id`,
        [saved.originalFilename, saved.storageKey, saved.url, saved.mimeType, saved.size, altText, user.id],
      );

      res.status(201).json({
        id: Number(inserted!.id),
        filename: saved.originalFilename,
        url: saved.url,
        mimeType: saved.mimeType,
        size: saved.size,
      });
    }),
  );

  router.get(
    "/best-practices",
    asyncHandler(async (req, res) => {
      const { resident } = await requireApprovedResident(req);
      const rows = await query<Record<string, unknown>>(
        `SELECT * FROM resident_best_practices WHERE "teacherId" = $1 ORDER BY "updatedAt" DESC`,
        [Number(resident.id)],
      );
      const enriched = await Promise.all(
        rows.map(async (r) => ({
          ...r,
          attachments: await query(
            `SELECT * FROM best_practice_attachments WHERE "practiceId" = $1 ORDER BY id ASC`,
            [Number(r.id)],
          ),
        })),
      );
      res.json(enriched);
    }),
  );

  router.post(
    "/best-practices",
    asyncHandler(async (req, res) => {
      const { user, resident } = await requireApprovedResident(req);
      const data = (req.body ?? {}) as Record<string, unknown>;

      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 120, true)!;
      const description = inputString(data, "description", 10_000, true)!;
      const modelSchool = inputString(data, "modelSchool", 255) || (resident.modelSchool as string | null) || null;
      const subject = inputString(data, "subject", 160);
      const educationLevel = inputString(data, "educationLevel", 120);
      const cohort = inputString(data, "cohort", 80) || (resident.cohort as string | null) || null;
      const teachingChallenge = inputString(data, "teachingChallenge", 8000);
      const strategy = inputString(data, "strategy", 255);
      const implementationSteps = inputString(data, "implementationSteps", 20_000);
      const learningOutcomes = inputString(data, "learningOutcomes", 8000);
      const lessonsLearned = inputString(data, "lessonsLearned", 8000);
      const recommendations = inputString(data, "recommendations", 8000);
      const mediaUrl = inputString(data, "mediaUrl", 700);
      const mediaType = data.mediaType ? String(data.mediaType) : null;
      if (mediaType && !["image", "video", "document"].includes(mediaType)) {
        throw new ApiError(400, "Invalid media type.");
      }

      // Residents can only save draft or submit for review
      const status = data.status === "pending_review" ? "pending_review" : "draft";

      const inserted = await queryOne<Record<string, unknown>>(
        `INSERT INTO resident_best_practices
         ("teacherId", "userId", title, category, "modelSchool", subject, "educationLevel", cohort, description, "teachingChallenge", strategy, "implementationSteps", "learningOutcomes", "lessonsLearned", recommendations, "mediaUrl", "mediaType", status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         RETURNING *`,
        [
          Number(resident.id),
          user.id,
          title,
          category,
          modelSchool,
          subject,
          educationLevel,
          cohort,
          description,
          teachingChallenge,
          strategy,
          implementationSteps,
          learningOutcomes,
          lessonsLearned,
          recommendations,
          mediaUrl,
          mediaType,
          status,
        ],
      );
      const practiceId = Number(inserted!.id);

      if (Array.isArray(data.attachments)) {
        for (const att of data.attachments) {
          if (!att || typeof att !== "object" || !att.url) continue;
          const fileType = ["image", "document", "video_link"].includes(String(att.fileType))
            ? String(att.fileType)
            : "document";
          await query(
            `INSERT INTO best_practice_attachments ("practiceId", "fileType", title, url, "mimeType", size, "uploadedBy")
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              practiceId,
              fileType,
              String(att.title ?? "Supporting resource").slice(0, 255),
              String(att.url).slice(0, 700),
              att.mimeType ? String(att.mimeType).slice(0, 120) : null,
              Number(att.size ?? 0) || 0,
              user.id,
            ],
          );
        }
      }

      if (status === "pending_review") {
        await notifyAdmins(
          "best_practice_submission",
          "New best practice submitted for review",
          `${String(resident.fullName ?? "A resident")} submitted "${title}" for moderation.`,
          "/admin",
        );
      }

      const attachments = await query(
        `SELECT * FROM best_practice_attachments WHERE "practiceId" = $1 ORDER BY id ASC`,
        [practiceId],
      );
      res.status(201).json({ ...inserted, attachments });
    }),
  );

  router.put(
    "/best-practices/:id",
    asyncHandler(async (req, res) => {
      const { user, resident } = await requireApprovedResident(req);
      const practiceId = Number(req.params.id);
      const existing = await queryOne<Record<string, unknown>>(
        "SELECT * FROM resident_best_practices WHERE id = $1 LIMIT 1",
        [practiceId],
      );
      if (!existing) throw new ApiError(404, "Best practice submission not found.");
      if (Number(existing.teacherId) !== Number(resident.id)) {
        throw new ApiError(403, "You can only edit your own best practice submissions.");
      }
      if (existing.status !== "draft" && existing.status !== "changes_requested") {
        throw new ApiError(409, "Only drafts or submissions with requested changes can be edited.");
      }

      const data = (req.body ?? {}) as Record<string, unknown>;
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 120, true)!;
      const description = inputString(data, "description", 10_000, true)!;
      const modelSchool = inputString(data, "modelSchool", 255) || (resident.modelSchool as string | null) || null;
      const subject = inputString(data, "subject", 160);
      const educationLevel = inputString(data, "educationLevel", 120);
      const cohort = inputString(data, "cohort", 80) || (resident.cohort as string | null) || null;
      const teachingChallenge = inputString(data, "teachingChallenge", 8000);
      const strategy = inputString(data, "strategy", 255);
      const implementationSteps = inputString(data, "implementationSteps", 20_000);
      const learningOutcomes = inputString(data, "learningOutcomes", 8000);
      const lessonsLearned = inputString(data, "lessonsLearned", 8000);
      const recommendations = inputString(data, "recommendations", 8000);
      const mediaUrl = inputString(data, "mediaUrl", 700);
      const mediaType = data.mediaType ? String(data.mediaType) : null;
      if (mediaType && !["image", "video", "document"].includes(mediaType)) {
        throw new ApiError(400, "Invalid media type.");
      }

      const nextStatus = data.status === "pending_review" ? "pending_review" : "draft";

      const updated = await queryOne<Record<string, unknown>>(
        `UPDATE resident_best_practices
         SET title=$1, category=$2, "modelSchool"=$3, subject=$4, "educationLevel"=$5, cohort=$6,
             description=$7, "teachingChallenge"=$8, strategy=$9, "implementationSteps"=$10,
             "learningOutcomes"=$11, "lessonsLearned"=$12, recommendations=$13, "mediaUrl"=$14,
             "mediaType"=$15, status=$16, "updatedAt"=NOW()
         WHERE id=$17 RETURNING *`,
        [
          title,
          category,
          modelSchool,
          subject,
          educationLevel,
          cohort,
          description,
          teachingChallenge,
          strategy,
          implementationSteps,
          learningOutcomes,
          lessonsLearned,
          recommendations,
          mediaUrl,
          mediaType,
          nextStatus,
          practiceId,
        ],
      );

      if (Array.isArray(data.attachments)) {
        await query(`DELETE FROM best_practice_attachments WHERE "practiceId" = $1`, [practiceId]);
        for (const att of data.attachments) {
          if (!att || typeof att !== "object" || !att.url) continue;
          const fileType = ["image", "document", "video_link"].includes(String(att.fileType))
            ? String(att.fileType)
            : "document";
          await query(
            `INSERT INTO best_practice_attachments ("practiceId", "fileType", title, url, "mimeType", size, "uploadedBy")
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            [
              practiceId,
              fileType,
              String(att.title ?? "Supporting resource").slice(0, 255),
              String(att.url).slice(0, 700),
              att.mimeType ? String(att.mimeType).slice(0, 120) : null,
              Number(att.size ?? 0) || 0,
              user.id,
            ],
          );
        }
      }

      if (nextStatus === "pending_review") {
        await notifyAdmins(
          "best_practice_submission",
          "Best practice submitted for review",
          `${String(resident.fullName ?? "A resident")} submitted "${title}" for review.`,
          "/admin",
        );
      }

      const attachments = await query(
        `SELECT * FROM best_practice_attachments WHERE "practiceId" = $1 ORDER BY id ASC`,
        [practiceId],
      );
      res.json({ ...updated, attachments });
    }),
  );

  router.delete(
    "/best-practices/:id",
    asyncHandler(async (req, res) => {
      const { resident } = await requireApprovedResident(req);
      const practiceId = Number(req.params.id);
      const existing = await queryOne<{ teacherId: number; status: string }>(
        `SELECT "teacherId", status FROM resident_best_practices WHERE id = $1 LIMIT 1`,
        [practiceId],
      );
      if (!existing) throw new ApiError(404, "Best practice not found.");
      if (Number(existing.teacherId) !== Number(resident.id)) {
        throw new ApiError(403, "You can only delete your own submissions.");
      }
      if (!["draft", "rejected", "changes_requested"].includes(existing.status)) {
        throw new ApiError(409, "Published or pending submissions cannot be deleted here.");
      }
      await query("DELETE FROM resident_best_practices WHERE id = $1", [practiceId]);
      res.json({ success: true });
    }),
  );

  router.get(
    "/notifications",
    asyncHandler(async (req, res) => {
      const { user } = await requireApprovedResident(req);
      const rows = await query(
        `SELECT * FROM notifications WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 50`,
        [user.id],
      );
      res.json(rows);
    }),
  );

  router.patch(
    "/notifications/:id/read",
    asyncHandler(async (req, res) => {
      const { user } = await requireApprovedResident(req);
      await query(
        `UPDATE notifications SET "readAt" = COALESCE("readAt", NOW()) WHERE id = $1 AND "userId" = $2`,
        [Number(req.params.id), user.id],
      );
      res.json({ success: true });
    }),
  );

  return router;
}
