import crypto from "crypto";
import dns from "dns/promises";
import net from "net";
import { Router, type NextFunction, type Request, type Response } from "express";
import type { PoolClient } from "pg";
import { query, queryOne, withTransaction } from "./db.js";
import {
  ApiError,
  asyncHandler,
  createNotification,
  detectSocialPlatformFromUrl,
  extractYouTubeVideoIdFromUrl,
  inputString,
  isValidEmail,
  loadSubmissionAttachments,
  logAdminActivity,
  notifyAdmins,
  parseJsonSafe,
  queryLimit,
  requireAdmin,
  requireEditor,
} from "./helpers.js";

const adminOnly = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await requireAdmin(req);
  next();
});

const editorOrAdmin = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await requireEditor(req);
  next();
});

function csvCell(value: unknown): string {
  const s = value === null || value === undefined ? "" : String(value);
  return `"${s.replace(/"/g, '""')}"`;
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b! >= 16 && b! <= 31) return true;
    if (a === 192 && b === 168) return true;
    return false;
  }
  const lower = ip.toLowerCase();
  return lower === "::1" || lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd");
}

async function isSafePublicHttpsUrl(rawUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:" || !parsed.hostname) return false;
    const host = parsed.hostname.toLowerCase();
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return false;
    if (net.isIP(host)) return !isPrivateIp(host);
    const records = await dns.lookup(host, { all: true }).catch(() => []);
    if (records.length === 0) return false;
    return records.every((r) => !isPrivateIp(r.address));
  } catch {
    return false;
  }
}

function htmlUnescape(input: string): string {
  return input
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .trim();
}

export function createAdminResidentsRouter(): Router {
  const router = Router();

  // =========================================================================
  // Resident Applications Workflow (Admin Only)
  // =========================================================================
  router.get(
    "/resident-applications",
    adminOnly,
    asyncHandler(async (req, res) => {
      const status = String(req.query.status ?? "").trim();
      const school = String(req.query.school ?? "").trim();
      const cohort = String(req.query.cohort ?? "").trim();
      const search = String(req.query.search ?? "").trim();

      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (status && status !== "all") {
        conditions.push(`rt.status = $${p++}`);
        params.push(status);
      }
      if (school && school !== "all") {
        conditions.push(`rt."modelSchool" = $${p++}`);
        params.push(school);
      }
      if (cohort && cohort !== "all") {
        conditions.push(`rt.cohort = $${p++}`);
        params.push(cohort);
      }
      if (search) {
        conditions.push(
          `(rt."fullName" ILIKE $${p} OR rt.email ILIKE $${p} OR rt."modelSchool" ILIKE $${p} OR rt.district ILIKE $${p})`,
        );
        params.push(`%${search}%`);
        p++;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const rows = await query<Record<string, unknown>>(
        `SELECT rt.*, u.name AS "reviewerName", lu.account_status AS "userAccountStatus", lu."lastSignedIn" AS "userLastSignedIn",
                (SELECT COUNT(*)::int FROM resident_best_practices rbp WHERE rbp."teacherId" = rt.id) AS "practiceCount"
         FROM resident_teachers rt
         LEFT JOIN users u ON rt."reviewedBy" = u.id
         LEFT JOIN users lu ON rt."userId" = lu.id
         ${where}
         ORDER BY (CASE rt.status WHEN 'pending' THEN 0 WHEN 'under_review' THEN 1 ELSE 2 END), rt."submittedAt" DESC, rt."createdAt" DESC`,
        params,
      );

      res.json(
        rows.map((r) => {
          const out: Record<string, unknown> = {
            ...r,
            supportingDocs: parseJsonSafe<unknown[]>(r.supportingDocsJson, []),
            pendingProfileChanges: parseJsonSafe<Record<string, unknown> | null>(r.pendingProfileChangesJson, null),
          };
          delete out.supportingDocsJson;
          delete out.pendingProfileChangesJson;
          return out;
        }),
      );
    }),
  );

  router.get(
    "/resident-applications/export",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const rows = await query<Record<string, unknown>>(
        `SELECT id, "fullName", email, phone, gender, district, sector, "modelSchool", "hostTtc", cohort, "participationYear", position, status, "submittedAt", "reviewedAt"
         FROM resident_teachers ORDER BY "submittedAt" DESC`,
      );
      const header = [
        "ID",
        "Full Name",
        "Email",
        "Phone",
        "Gender",
        "District",
        "Sector",
        "Model School",
        "Host TTC",
        "Cohort",
        "Year",
        "Position",
        "Status",
        "Submitted At",
        "Reviewed At",
      ]
        .map(csvCell)
        .join(",");
      const lines = rows.map((r) =>
        [
          r.id,
          r.fullName,
          r.email,
          r.phone,
          r.gender,
          r.district,
          r.sector,
          r.modelSchool,
          r.hostTtc,
          r.cohort,
          r.participationYear,
          r.position,
          r.status,
          r.submittedAt,
          r.reviewedAt,
        ]
          .map(csvCell)
          .join(","),
      );
      const dateStr = new Date().toISOString().slice(0, 10);
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="ptrp-resident-applications-${dateStr}.csv"`);
      res.send([header, ...lines].join("\r\n"));
    }),
  );

  router.get(
    "/resident-applications/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const row = await queryOne<Record<string, unknown>>(
        `SELECT rt.*, u.name AS "reviewerName", lu.account_status AS "userAccountStatus", lu."lastSignedIn" AS "userLastSignedIn"
         FROM resident_teachers rt
         LEFT JOIN users u ON rt."reviewedBy" = u.id
         LEFT JOIN users lu ON rt."userId" = lu.id
         WHERE rt.id = $1 LIMIT 1`,
        [id],
      );
      if (!row) throw new ApiError(404, "Resident application not found.");

      const history = await query(
        `SELECT rah.*, u.name AS "actorName"
         FROM resident_application_history rah
         LEFT JOIN users u ON rah."actorUserId" = u.id
         WHERE rah."residentTeacherId" = $1
         ORDER BY rah."createdAt" DESC, rah.id DESC`,
        [id],
      );
      const fsRow = await queryOne<{ id: number; referenceNumber: string; submittedAt: string; status: string }>(
        `SELECT id, "referenceNumber", "submittedAt", status
         FROM "formSubmissions"
         WHERE "linkedEntityType" = 'resident_teachers' AND "linkedEntityId" = $1
         ORDER BY id DESC LIMIT 1`,
        [id],
      );
      const attachments = fsRow ? await loadSubmissionAttachments(Number(fsRow.id)) : [];
      const bestPractices = await query(
        `SELECT id, title, category, status, "createdAt" FROM resident_best_practices WHERE "teacherId" = $1 ORDER BY "updatedAt" DESC`,
        [id],
      );

      const out: Record<string, unknown> = {
        ...row,
        supportingDocs: parseJsonSafe<unknown[]>(row.supportingDocsJson, []),
        pendingProfileChanges: parseJsonSafe<Record<string, unknown> | null>(row.pendingProfileChangesJson, null),
        history,
        formSubmission: fsRow,
        attachments,
        bestPractices,
      };
      delete out.supportingDocsJson;
      delete out.pendingProfileChangesJson;
      res.json(out);
    }),
  );

  router.patch(
    "/resident-applications/:id/decision",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const action = String(data.action ?? "");
      const note = inputString(data, "note", 4000) ?? inputString(data, "reason", 4000) ?? "";
      const validActions = [
        "under_review",
        "approve",
        "publish",
        "reject",
        "request_info",
        "suspend",
        "reinstate",
        "approve_profile_changes",
      ];
      if (!validActions.includes(action)) {
        throw new ApiError(400, "Invalid application decision action.");
      }
      if ((action === "reject" || action === "request_info") && !note.trim()) {
        throw new ApiError(
          400,
          action === "reject" ? "Please provide a rejection reason." : "Please specify what additional information is requested.",
        );
      }

      const result = await withTransaction(async (client: PoolClient) => {
        const resident = await queryOne<Record<string, unknown>>(
          "SELECT * FROM resident_teachers WHERE id = $1 LIMIT 1 FOR UPDATE",
          [id],
          client,
        );
        if (!resident) throw new ApiError(404, "Resident application not found.");

        const fromStatus = String(resident.status);
        let toStatus = fromStatus;
        let linkedUserId = resident.userId ? Number(resident.userId) : null;

        if (!linkedUserId) {
          const uRow = await queryOne<{ id: number }>(
            "SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE",
            [String(resident.email ?? "")],
            client,
          );
          if (uRow) {
            linkedUserId = uRow.id;
          } else if (action === "approve" || action === "publish" || action === "reinstate") {
            const insUser = await queryOne<{ id: number }>(
              `INSERT INTO users (name, email, role, account_status, account_type, "loginMethod")
               VALUES ($1, $2, 'user', 'active', 'resident_teacher', 'local') RETURNING id`,
              [String(resident.fullName ?? ""), String(resident.email ?? "").toLowerCase()],
              client,
            );
            linkedUserId = insUser!.id;
          }
        }

        if (action === "under_review") {
          toStatus = "under_review";
          await query(
            `UPDATE resident_teachers SET status='under_review', "userId"=COALESCE("userId", $1), "reviewedAt"=NOW(), "reviewedBy"=$2, "updatedAt"=NOW() WHERE id=$3`,
            [linkedUserId, actor.id, id],
            client,
          );
        } else if (action === "approve" || action === "publish") {
          toStatus = action === "publish" ? "published" : "approved";
          const pubExpr = action === "publish" ? `COALESCE("publishedAt", NOW())` : `"publishedAt"`;
          await query(
            `UPDATE resident_teachers
             SET status=$1, "userId"=$2, "rejectionReason"=NULL, "infoRequestNote"=NULL, "reviewedAt"=NOW(), "reviewedBy"=$3,
                 "publishedAt"=${pubExpr}, "updatedAt"=NOW()
             WHERE id=$4`,
            [toStatus, linkedUserId, actor.id, id],
            client,
          );
          if (linkedUserId) {
            await query(
              `UPDATE users SET account_status='active',
               account_type=(CASE WHEN role IN ('admin','super_admin') THEN account_type ELSE 'resident_teacher' END),
               "updatedAt"=NOW() WHERE id=$1`,
              [linkedUserId],
              client,
            );
          }
        } else if (action === "reject") {
          toStatus = "rejected";
          await query(
            `UPDATE resident_teachers SET status='rejected', "rejectionReason"=$1, "reviewedAt"=NOW(), "reviewedBy"=$2, "updatedAt"=NOW() WHERE id=$3`,
            [note, actor.id, id],
            client,
          );
          if (linkedUserId) {
            await query(
              `UPDATE users SET account_status='inactive', "updatedAt"=NOW() WHERE id=$1 AND role='user'`,
              [linkedUserId],
              client,
            );
          }
        } else if (action === "request_info") {
          toStatus = "under_review";
          await query(
            `UPDATE resident_teachers SET status='under_review', "infoRequestNote"=$1, "reviewedAt"=NOW(), "reviewedBy"=$2, "updatedAt"=NOW() WHERE id=$3`,
            [note, actor.id, id],
            client,
          );
        } else if (action === "suspend") {
          toStatus = "suspended";
          await query(
            `UPDATE resident_teachers SET status='suspended', "infoRequestNote"=COALESCE(NULLIF($1, ''), "infoRequestNote"), "reviewedAt"=NOW(), "reviewedBy"=$2, "updatedAt"=NOW() WHERE id=$3`,
            [note, actor.id, id],
            client,
          );
          if (linkedUserId) {
            await query(
              `UPDATE users SET account_status='inactive', "updatedAt"=NOW() WHERE id=$1 AND role='user'`,
              [linkedUserId],
              client,
            );
          }
        } else if (action === "reinstate") {
          toStatus = "approved";
          await query(
            `UPDATE resident_teachers SET status='approved', "rejectionReason"=NULL, "infoRequestNote"=NULL, "reviewedAt"=NOW(), "reviewedBy"=$1, "updatedAt"=NOW() WHERE id=$2`,
            [actor.id, id],
            client,
          );
          if (linkedUserId) {
            await query(`UPDATE users SET account_status='active', "updatedAt"=NOW() WHERE id=$1`, [linkedUserId], client);
          }
        } else if (action === "approve_profile_changes") {
          const pending = parseJsonSafe<Record<string, unknown>>(resident.pendingProfileChangesJson, {});
          const newSchool = pending.modelSchool ?? resident.modelSchool ?? null;
          const newCohort = pending.cohort ?? resident.cohort ?? null;
          await query(
            `UPDATE resident_teachers SET "modelSchool"=$1, cohort=$2, "pendingProfileChangesJson"=NULL, "reviewedAt"=NOW(), "reviewedBy"=$3, "updatedAt"=NOW() WHERE id=$4`,
            [newSchool, newCohort, actor.id, id],
            client,
          );
        }

        const formStatus =
          toStatus === "approved" || toStatus === "published"
            ? "approved"
            : toStatus === "rejected"
              ? "rejected"
              : "under_review";

        await query(
          `UPDATE "formSubmissions"
           SET status=$1, "reviewNotes"=COALESCE(NULLIF($2, ''), "reviewNotes"), "reviewedAt"=NOW(), "reviewedBy"=$3, "updatedAt"=NOW()
           WHERE "linkedEntityType"='resident_teachers' AND "linkedEntityId"=$4`,
          [formStatus, note, actor.id, id],
          client,
        );

        await query(
          `INSERT INTO resident_application_history ("residentTeacherId", "actorUserId", action, "fromStatus", "toStatus", note)
           VALUES ($1,$2,$3,$4,$5,$6)`,
          [id, actor.id, action, fromStatus, toStatus, note || null],
          client,
        );

        return { fromStatus, toStatus, linkedUserId };
      });

      await logAdminActivity(actor.id, `resident_application_${action}`, "resident_teachers", id, {
        from: result.fromStatus,
        to: result.toStatus,
        note,
      });

      if (result.linkedUserId) {
        const notifMap: Record<string, [string, string, string]> = {
          approve: ["Application Approved", "Your PTRP resident teacher registration has been approved. You can now sign in to the Residents Portal.", "/resident-portal"],
          publish: ["Application Approved & Published", "Your PTRP resident profile is approved and now visible in the directory. Welcome to the Residents Portal!", "/resident-portal"],
          reject: ["Application Decision", `Your resident registration was not approved. Reason: ${note}`, "/portal"],
          request_info: ["Additional Information Requested", `An administrator requested more information on your application: ${note}`, "/portal"],
          suspend: ["Residents Portal Account Suspended", "Your Residents Portal access has been suspended. Please contact an administrator.", "/portal"],
          reinstate: ["Residents Portal Access Reinstated", "Your Residents Portal access has been restored.", "/resident-portal"],
          approve_profile_changes: ["Profile Change Approved", "Your requested school/cohort update has been approved.", "/resident-portal"],
        };
        const msg = notifMap[action];
        if (msg) {
          await createNotification(result.linkedUserId, `resident_status_${action}`, msg[0], msg[1], msg[2]);
        }
      }

      res.json(await queryOne("SELECT * FROM resident_teachers WHERE id = $1 LIMIT 1", [id]));
    }),
  );

  // ---------- Resident Teachers Admin CRUD ----------
  router.get(
    "/resident-teachers",
    adminOnly,
    asyncHandler(async (req, res) => {
      const status = String(req.query.status ?? "").trim();
      const search = String(req.query.search ?? "").trim();
      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (status) {
        conditions.push(`rt.status = $${p++}`);
        params.push(status);
      }
      if (search) {
        conditions.push(`(rt."fullName" ILIKE $${p} OR rt.email ILIKE $${p} OR rt."modelSchool" ILIKE $${p})`);
        params.push(`%${search}%`);
        p++;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      res.json(
        await query(
          `SELECT rt.*, u.name AS "reviewerName"
           FROM resident_teachers rt LEFT JOIN users u ON rt."reviewedBy" = u.id
           ${where} ORDER BY rt."createdAt" DESC`,
          params,
        ),
      );
    }),
  );

  router.post(
    "/resident-teachers",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const fullName = inputString(data, "fullName", 255, true)!;
      const email = inputString(data, "email", 320, true)!.toLowerCase();
      if (!isValidEmail(email)) throw new ApiError(400, "Please provide a valid email address.");
      const status = String(data.status ?? "pending");
      if (!["draft", "pending", "under_review", "approved", "published", "rejected", "suspended", "unpublished"].includes(status)) {
        throw new ApiError(400, "Invalid status.");
      }
      const isFeatured = data.isFeatured ? 1 : 0;
      const isAlumni = data.isAlumni ? 1 : 0;
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;

      const rawDocs = Array.isArray(data.supportingDocs) ? data.supportingDocs : [];
      const supportingDocs = rawDocs
        .map((doc) => {
          if (!doc || typeof doc !== "object") return null;
          const d = doc as Record<string, unknown>;
          const url = typeof d.url === "string" ? d.url.trim().slice(0, 700) : "";
          if (!url) return null;
          return {
            title: typeof d.title === "string" && d.title.trim() ? d.title.trim().slice(0, 200) : "Supporting document",
            url,
            mimeType: typeof d.mimeType === "string" ? d.mimeType.trim().slice(0, 120) : undefined,
          };
        })
        .filter((d): d is { title: string; url: string; mimeType: string | undefined } => Boolean(d));
      const supportingDocsJson = JSON.stringify(supportingDocs);

      const values = [
        fullName,
        email,
        inputString(data, "phone", 64),
        data.gender ? String(data.gender) : null,
        inputString(data, "district", 120),
        inputString(data, "sector", 120),
        inputString(data, "modelSchool", 255),
        inputString(data, "hostTtc", 160),
        inputString(data, "cohort", 80),
        inputString(data, "participationYear", 40),
        inputString(data, "teachingExperience", 120),
        inputString(data, "qualifications", 4000),
        inputString(data, "position", 255),
        inputString(data, "bestPractice", 255),
        inputString(data, "bestPracticeDescription", 5000),
        inputString(data, "subjects", 5000),
        inputString(data, "skills", 5000),
        inputString(data, "contributions", 5000),
        inputString(data, "bio", 5000),
        inputString(data, "photoUrl", 700),
        status,
        isFeatured,
        isAlumni,
        displayOrder,
        supportingDocsJson,
      ];

      let row: Record<string, unknown> | null = null;
      const rtPubUpdateExpr = status === "published" ? `COALESCE("publishedAt", NOW())` : `"publishedAt"`;
      const rtPubInsertExpr = status === "published" ? "NOW()" : "NULL";
      if (id > 0) {
        row = await queryOne(
          `UPDATE resident_teachers
           SET "fullName"=$1, email=$2, phone=$3, gender=$4, district=$5, sector=$6, "modelSchool"=$7, "hostTtc"=$8,
               cohort=$9, "participationYear"=$10, "teachingExperience"=$11, qualifications=$12, position=$13,
               "bestPractice"=$14, "bestPracticeDescription"=$15, subjects=$16, skills=$17, contributions=$18, bio=$19,
               "photoUrl"=$20, status=$21, "isFeatured"=$22, "isAlumni"=$23, "displayOrder"=$24, "supportingDocsJson"=$25,
               "publishedAt"=${rtPubUpdateExpr},
               "updatedAt"=NOW()
           WHERE id=$26 RETURNING *`,
          [...values, id],
        );
      } else {
        const dup = await queryOne("SELECT id FROM resident_teachers WHERE LOWER(email) = LOWER($1) LIMIT 1", [email]);
        if (dup) throw new ApiError(409, "A registration with this email already exists.");
        row = await queryOne(
          `INSERT INTO resident_teachers
           ("fullName", email, phone, gender, district, sector, "modelSchool", "hostTtc", cohort, "participationYear", "teachingExperience", qualifications, position, "bestPractice", "bestPracticeDescription", subjects, skills, contributions, bio, "photoUrl", status, "isFeatured", "isAlumni", "displayOrder", "supportingDocsJson", "publishedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,${rtPubInsertExpr})
           RETURNING *`,
          values,
        );
      }

      await logAdminActivity(user.id, "saved_resident_teacher", "resident_teacher", Number(row!.id), {
        fullName,
        email,
        status,
      });
      res.json(row);
    }),
  );

  router.patch(
    "/resident-teachers/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const teacherId = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const status = String(data.status ?? "");
      if (!["draft", "pending", "under_review", "approved", "published", "rejected", "suspended", "unpublished"].includes(status)) {
        throw new ApiError(400, "Invalid status.");
      }
      const teacher = await queryOne<Record<string, unknown>>(
        "SELECT * FROM resident_teachers WHERE id = $1 LIMIT 1",
        [teacherId],
      );
      if (!teacher) throw new ApiError(404, "Resident teacher not found.");

      const isFeatured = "isFeatured" in data ? (data.isFeatured ? 1 : 0) : Number(teacher.isFeatured ?? 0);
      const displayOrder =
        "displayOrder" in data && Number.isFinite(Number(data.displayOrder))
          ? Math.round(Number(data.displayOrder))
          : Number(teacher.displayOrder ?? 0);

      const pubExpr = status === "published" ? "NOW()" : status === "unpublished" ? "NULL" : `"publishedAt"`;
      const revAtExpr = status === "pending" ? "NULL" : "NOW()";
      const revByExpr = status === "pending" ? "NULL" : "$4";
      const updated = await queryOne(
        `UPDATE resident_teachers
         SET status = $1, "isFeatured" = $2, "displayOrder" = $3,
             "publishedAt" = ${pubExpr},
             "reviewedAt" = ${revAtExpr},
             "reviewedBy" = ${revByExpr},
             "updatedAt" = NOW()
         WHERE id = $5 RETURNING *`,
        [status, isFeatured, displayOrder, user.id, teacherId],
      );

      if (teacher.userId) {
        const accStatus = status === "approved" || status === "published" ? "active" : "inactive";
        await query(`UPDATE users SET account_status = $1, "updatedAt" = NOW() WHERE id = $2 AND role = 'user'`, [
          accStatus,
          Number(teacher.userId),
        ]);
      }

      await logAdminActivity(user.id, "status_changed_resident_teacher", "resident_teacher", teacherId, {
        status,
        isFeatured,
        displayOrder,
      });
      res.json(updated);
    }),
  );

  router.delete(
    "/resident-teachers/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const teacherId = Number(req.params.id);
      const teacher = await queryOne<{ fullName: string }>(
        `SELECT "fullName" FROM resident_teachers WHERE id = $1 LIMIT 1`,
        [teacherId],
      );
      if (!teacher) throw new ApiError(404, "Resident teacher not found.");
      await query(`DELETE FROM resident_best_practices WHERE "teacherId" = $1`, [teacherId]);
      await query(`DELETE FROM resident_teachers WHERE id = $1`, [teacherId]);
      await logAdminActivity(user.id, "deleted_resident_teacher", "resident_teacher", teacherId, {
        fullName: teacher.fullName,
      });
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Best Practices Moderation (Admin & Editor)
  // =========================================================================
  router.get(
    "/resident-best-practices",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const status = String(req.query.status ?? "").trim();
      const search = String(req.query.search ?? "").trim();
      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (status && status !== "all") {
        conditions.push(`rbp.status = $${p++}`);
        params.push(status);
      }
      if (search) {
        conditions.push(`(rbp.title ILIKE $${p} OR rbp.description ILIKE $${p} OR rt."fullName" ILIKE $${p} OR rbp.subject ILIKE $${p})`);
        params.push(`%${search}%`);
        p++;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const rows = await query<Record<string, unknown>>(
        `SELECT rbp.*, rt."fullName" AS "teacherName", rt.email AS "teacherEmail",
                COALESCE(NULLIF(rbp."modelSchool", ''), rt."modelSchool") AS "resolvedSchool",
                (SELECT COUNT(*)::int FROM best_practice_attachments bpa WHERE bpa."practiceId" = rbp.id) AS "attachmentCount",
                (SELECT COUNT(*)::int FROM best_practice_comments bpc WHERE bpc."practiceId" = rbp.id AND bpc.status <> 'deleted') AS "commentCount"
         FROM resident_best_practices rbp
         LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         ${where}
         ORDER BY (CASE rbp.status WHEN 'pending_review' THEN 0 WHEN 'changes_requested' THEN 1 ELSE 2 END), rbp."updatedAt" DESC`,
        params,
      );
      const enriched = await Promise.all(
        rows.map(async (r) => ({
          ...r,
          attachments: await query(`SELECT * FROM best_practice_attachments WHERE "practiceId" = $1 ORDER BY id ASC`, [
            Number(r.id),
          ]),
        })),
      );
      res.json(enriched);
    }),
  );

  router.post(
    "/resident-best-practices",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const user = await requireEditor(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const teacherId = Number(data.teacherId ?? 0) || 0;
      if (!teacherId) throw new ApiError(400, "Teacher ID is required.");
      const title = inputString(data, "title", 255, true)!;
      const category = inputString(data, "category", 120, true)!;
      const description = inputString(data, "description", 10_000, true)!;
      const status = String(data.status ?? "published");
      if (!["draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"].includes(status)) {
        throw new ApiError(400, "Invalid best practice status.");
      }
      const mediaType = data.mediaType ? String(data.mediaType) : null;
      if (mediaType && !["image", "video", "document"].includes(mediaType)) throw new ApiError(400, "Invalid media type.");
      const isFeatured = data.isFeatured ? 1 : 0;

      const vals = [
        teacherId,
        title,
        category,
        inputString(data, "modelSchool", 255),
        inputString(data, "subject", 160),
        inputString(data, "educationLevel", 120),
        inputString(data, "cohort", 80),
        description,
        inputString(data, "teachingChallenge", 8000),
        inputString(data, "strategy", 255),
        inputString(data, "implementationSteps", 20000),
        inputString(data, "learningOutcomes", 8000),
        inputString(data, "lessonsLearned", 8000),
        inputString(data, "recommendations", 8000),
        inputString(data, "mediaUrl", 700),
        mediaType,
        status,
        isFeatured,
      ];

      let row: Record<string, unknown> | null = null;
      const bpPubUpdateExpr = status === "published" ? `COALESCE("publishedAt", NOW())` : `"publishedAt"`;
      const bpPubInsertExpr = status === "published" ? "NOW()" : "NULL";
      if (id > 0) {
        row = await queryOne(
          `UPDATE resident_best_practices
           SET "teacherId"=$1, title=$2, category=$3, "modelSchool"=$4, subject=$5, "educationLevel"=$6, cohort=$7,
               description=$8, "teachingChallenge"=$9, strategy=$10, "implementationSteps"=$11, "learningOutcomes"=$12,
               "lessonsLearned"=$13, recommendations=$14, "mediaUrl"=$15, "mediaType"=$16, status=$17, "isFeatured"=$18,
               "publishedAt"=${bpPubUpdateExpr},
               "updatedAt"=NOW()
           WHERE id=$19 RETURNING *`,
          [...vals, id],
        );
      } else {
        row = await queryOne(
          `INSERT INTO resident_best_practices
           ("teacherId", title, category, "modelSchool", subject, "educationLevel", cohort, description, "teachingChallenge", strategy, "implementationSteps", "learningOutcomes", "lessonsLearned", recommendations, "mediaUrl", "mediaType", status, "isFeatured", "publishedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,${bpPubInsertExpr})
           RETURNING *`,
          vals,
        );
      }
      await logAdminActivity(user.id, "saved_best_practice", "resident_best_practice", Number(row!.id), {
        title,
        status,
      });
      res.json(row);
    }),
  );

  router.patch(
    "/resident-best-practices/:id/review",
    editorOrAdmin,
    asyncHandler(async (req, res) => {
      const actor = await requireEditor(req);
      const practiceId = Number(req.params.id);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const action = String(data.action ?? "");
      const feedback = inputString(data, "feedback", 4000) ?? inputString(data, "reviewFeedback", 4000) ?? "";
      if (!["publish", "approve", "request_changes", "reject", "archive", "restore", "feature", "unfeature"].includes(action)) {
        throw new ApiError(400, "Invalid moderation action.");
      }
      if ((action === "request_changes" || action === "reject") && !feedback.trim()) {
        throw new ApiError(400, "Please provide feedback or a reason for this decision.");
      }

      const practice = await queryOne<Record<string, unknown>>(
        `SELECT rbp.*, rt."userId" AS "residentUserId"
         FROM resident_best_practices rbp LEFT JOIN resident_teachers rt ON rbp."teacherId" = rt.id
         WHERE rbp.id = $1 LIMIT 1`,
        [practiceId],
      );
      if (!practice) throw new ApiError(404, "Best practice not found.");

      if (action === "feature" || action === "unfeature") {
        await query(
          `UPDATE resident_best_practices SET "isFeatured" = $1, "updatedAt" = NOW() WHERE id = $2`,
          [action === "feature" ? 1 : 0, practiceId],
        );
      } else {
        const statusMap: Record<string, string> = {
          publish: "published",
          approve: "published",
          request_changes: "changes_requested",
          reject: "rejected",
          archive: "archived",
          restore: "draft",
        };
        const nextStatus = statusMap[action]!;
        const pubExpr = nextStatus === "published" ? `COALESCE("publishedAt", NOW())` : `"publishedAt"`;
        await query(
          `UPDATE resident_best_practices
           SET status = $1, "reviewFeedback" = $2, "reviewedBy" = $3, "reviewedAt" = NOW(),
               "publishedAt" = ${pubExpr},
               "updatedAt" = NOW()
           WHERE id = $4`,
          [nextStatus, feedback || null, actor.id, practiceId],
        );

        const targetUserId = Number(practice.userId || practice.residentUserId || 0);
        if (targetUserId > 0) {
          const titleStr = String(practice.title ?? "");
          const msgMap: Record<string, [string, string, string]> = {
            published: ["Best Practice Published", `Your best practice "${titleStr}" has been approved and published in the public library.`, `/practices/${practiceId}`],
            changes_requested: ["Changes Requested on Best Practice", `Feedback for "${titleStr}": ${feedback}`, "/resident-portal"],
            rejected: ["Best Practice Submission Declined", `Your submission "${titleStr}" was declined: ${feedback}`, "/resident-portal"],
          };
          const msg = msgMap[nextStatus];
          if (msg) await createNotification(targetUserId, `practice_${nextStatus}`, msg[0], msg[1], msg[2]);
        }
      }

      await logAdminActivity(actor.id, `best_practice_${action}`, "resident_best_practice", practiceId, { feedback });
      res.json(await queryOne("SELECT * FROM resident_best_practices WHERE id = $1 LIMIT 1", [practiceId]));
    }),
  );

  router.delete(
    "/resident-best-practices/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM resident_best_practices WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_best_practice", "resident_best_practice", id, {});
      res.json({ success: true });
    }),
  );

  // ---------- Best Practices Comments Moderation ----------
  router.get(
    "/best-practices/comments",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT bpc.*, rbp.title AS "practiceTitle"
           FROM best_practice_comments bpc
           LEFT JOIN resident_best_practices rbp ON bpc."practiceId" = rbp.id
           WHERE bpc.status <> 'deleted'
           ORDER BY (CASE bpc.status WHEN 'reported' THEN 0 ELSE 1 END), bpc."createdAt" DESC LIMIT 200`,
        ),
      );
    }),
  );

  router.patch(
    "/best-practices/comments/:id/restore",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query(
        `UPDATE best_practice_comments SET status = 'visible', "reportReason" = NULL, "updatedAt" = NOW() WHERE id = $1`,
        [id],
      );
      await logAdminActivity(actor.id, "restored_practice_comment", "best_practice_comments", id, {});
      res.json({ success: true });
    }),
  );

  router.delete(
    "/best-practices/comments/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query(`UPDATE best_practice_comments SET status = 'deleted', "updatedAt" = NOW() WHERE id = $1`, [id]);
      await logAdminActivity(actor.id, "deleted_practice_comment", "best_practice_comments", id, {});
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Social Media Integration (Admin Only)
  // =========================================================================
  router.get(
    "/social/accounts",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(
          `SELECT id, platform, "accountId", "accountName", "pageId", status, "syncSchedule", "lastSyncAt", "syncError", "createdAt", "updatedAt"
           FROM social_accounts ORDER BY platform, "accountName"`,
        ),
      );
    }),
  );

  router.post(
    "/social/accounts",
    adminOnly,
    asyncHandler(async (req, res) => {
      const data = (req.body ?? {}) as Record<string, unknown>;
      const platform = inputString(data, "platform", 50, true)!;
      if (!["facebook", "instagram", "youtube", "tiktok", "x", "website"].includes(platform)) {
        throw new ApiError(400, "Invalid platform.");
      }
      const accountId = inputString(data, "accountId", 255, true)!;
      const accountName = inputString(data, "accountName", 255, true)!;
      const pageId = inputString(data, "pageId", 255);
      const accessToken = inputString(data, "accessToken", 5000);
      const refreshToken = inputString(data, "refreshToken", 5000);
      const tokenExpiresAt = data.tokenExpiresAt ? String(data.tokenExpiresAt) : null;
      const syncScheduleRaw = inputString(data, "syncSchedule", 20) ?? "daily";
      const syncSchedule = ["manual", "hourly", "daily", "weekly"].includes(syncScheduleRaw) ? syncScheduleRaw : "daily";

      const row = await queryOne(
        `INSERT INTO social_accounts (platform, "accountId", "accountName", "pageId", "accessToken", "refreshToken", "tokenExpiresAt", status, "syncSchedule")
         VALUES ($1,$2,$3,$4,$5,$6,$7,'connected',$8)
         ON CONFLICT (platform, "accountId") DO UPDATE SET
           "accountName" = EXCLUDED."accountName", "pageId" = EXCLUDED."pageId",
           "accessToken" = EXCLUDED."accessToken", "refreshToken" = EXCLUDED."refreshToken",
           "tokenExpiresAt" = EXCLUDED."tokenExpiresAt", status = 'connected',
           "syncSchedule" = EXCLUDED."syncSchedule", "updatedAt" = NOW()
         RETURNING id, platform, "accountId", "accountName", "pageId", status, "syncSchedule", "lastSyncAt", "syncError", "createdAt", "updatedAt"`,
        [platform, accountId, accountName, pageId, accessToken, refreshToken, tokenExpiresAt, syncSchedule],
      );
      res.status(201).json(row);
    }),
  );

  router.delete(
    "/social/accounts/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      await query("DELETE FROM social_accounts WHERE id = $1", [Number(req.params.id)]);
      res.json({ success: true });
    }),
  );

  router.get(
    "/social/posts",
    adminOnly,
    asyncHandler(async (req, res) => {
      const status = String(req.query.status ?? "all");
      const platform = String(req.query.platform ?? "").trim();
      const section = String(req.query.section ?? "").trim();
      const category = String(req.query.category ?? "").trim();
      const limit = queryLimit(req, 100, 300);

      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (status && status !== "all") {
        conditions.push(`sp."websiteStatus" = $${p++}`);
        params.push(status);
      }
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
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      params.push(limit);

      res.json(
        await query(
          `SELECT sp.*, COALESCE(sa."accountName", sp."authorName", 'Manual Import') AS "accountName", u.name AS "approverName"
           FROM social_posts sp
           LEFT JOIN social_accounts sa ON sp."accountId" = sa.id
           LEFT JOIN users u ON sp."approvedBy" = u.id
           ${where}
           ORDER BY sp."isFeatured" DESC, sp."displayOrder" ASC, COALESCE(sp."publishedAt", sp."createdAt") DESC LIMIT $${p}`,
          params,
        ),
      );
    }),
  );

  router.post(
    "/social/inspect-url",
    adminOnly,
    asyncHandler(async (req, res) => {
      const url = String((req.body as Record<string, unknown>)?.url ?? "").trim();
      if (!url || url.length > 700 || !(await isSafePublicHttpsUrl(url))) {
        throw new ApiError(400, "URL must use HTTPS and point to a public external domain.");
      }

      const platform = detectSocialPlatformFromUrl(url);
      const ytId = extractYouTubeVideoIdFromUrl(url);
      const platformPostId = ytId || crypto.createHash("sha1").update(url.toLowerCase()).digest("hex").slice(0, 32);

      const duplicate = await queryOne<{ id: number }>(
        `SELECT id FROM social_posts WHERE (platform = $1 AND "platformPostId" = $2) OR "postUrl" = $3 LIMIT 1`,
        [platform, platformPostId, url],
      );

      const result: Record<string, unknown> = {
        postUrl: url,
        platform,
        platformPostId,
        title: "",
        message: "",
        authorName: "",
        attribution: "",
        mediaUrl: "",
        thumbnailUrl: "",
        embedUrl: "",
        mediaType: platform === "youtube" ? "video" : "image",
        publishedAt: "",
        websiteSection: platform === "youtube" ? "videos" : platform === "website" ? "news" : "homepage",
        accessible: false,
        notice: null,
        duplicateExists: Boolean(duplicate),
        duplicateId: duplicate?.id ?? null,
      };

      if (ytId) {
        result.embedUrl = `https://www.youtube.com/embed/${ytId}?rel=0`;
        result.thumbnailUrl = `https://i.ytimg.com/vi/${ytId}/hqdefault.jpg`;
        result.mediaUrl = result.thumbnailUrl;
        result.mediaType = "video";
        try {
          const resp = await fetch(
            `https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${ytId}`)}&format=json`,
            { signal: AbortSignal.timeout(8000) },
          );
          if (resp.ok) {
            const oembed = (await resp.json()) as Record<string, unknown>;
            result.accessible = true;
            result.title = String(oembed.title ?? "");
            result.authorName = String(oembed.author_name ?? "YouTube").trim() || "YouTube";
            result.attribution = `YouTube · ${String(result.authorName)}`;
            if (oembed.thumbnail_url) {
              result.thumbnailUrl = String(oembed.thumbnail_url);
              result.mediaUrl = result.thumbnailUrl;
            }
          } else {
            result.notice = "YouTube oEmbed could not be reached automatically; fill in the title and date manually before importing.";
          }
        } catch {
          result.notice = "YouTube oEmbed could not be reached automatically; fill in the title and date manually before importing.";
        }
        res.json(result);
        return;
      }

      if (["facebook", "instagram", "tiktok", "x"].includes(platform)) {
        result.notice = `${platform[0]!.toUpperCase() + platform.slice(1)} restricts unauthenticated scraping. Please enter the verified title, caption, date, and approved image reference below.`;
        result.attribution = `${platform[0]!.toUpperCase() + platform.slice(1)} · PTR Alumni Network`;
        res.json(result);
        return;
      }

      try {
        const resp = await fetch(url, {
          headers: { "User-Agent": "Mozilla/5.0 PTRP-Bot/1.0", Accept: "text/html" },
          signal: AbortSignal.timeout(8000),
        });
        if (!resp.ok) {
          result.notice = "The destination page blocked automated inspection or timed out. Fill in the verified details manually.";
          res.json(result);
          return;
        }
        const html = await resp.text();
        result.accessible = true;
        const readMeta = (name: string) => {
          const re = new RegExp(`<meta[^>]+(?:property|name)=["']${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["'][^>]+content=["']([^"']*)["']`, "i");
          const m = html.match(re);
          return m ? htmlUnescape(m[1]!) : "";
        };
        let title = readMeta("og:title");
        if (!title) {
          const tm = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
          if (tm) title = htmlUnescape(tm[1]!.replace(/\s+/g, " "));
        }
        result.title = title;
        result.message = readMeta("og:description") || readMeta("description");
        const ogImg = readMeta("og:image");
        if (ogImg) {
          result.thumbnailUrl = ogImg;
          result.mediaUrl = ogImg;
        }
        const pub = readMeta("article:published_time");
        if (pub && !Number.isNaN(Date.parse(pub))) {
          result.publishedAt = new Date(pub).toISOString().slice(0, 10);
        }
        const host = new URL(url).hostname;
        result.authorName = readMeta("og:site_name") || host;
        result.attribution = `Source: ${String(result.authorName)}`;
      } catch {
        result.notice = "The destination page blocked automated inspection or timed out. Fill in the verified details manually.";
      }
      res.json(result);
    }),
  );

  router.post(
    "/social/import",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const postUrl = inputString(data, "postUrl", 700, true)!;
      const platform = inputString(data, "platform", 50, true)!;
      if (!["facebook", "instagram", "youtube", "tiktok", "x", "website"].includes(platform)) {
        throw new ApiError(400, "Unsupported source platform.");
      }
      if (!/^https?:\/\//i.test(postUrl)) throw new ApiError(400, "Original URL must start with https:// or http://.");

      let platformPostId = inputString(data, "platformPostId", 255);
      if (!platformPostId) {
        platformPostId =
          extractYouTubeVideoIdFromUrl(postUrl) ??
          crypto.createHash("sha1").update(postUrl.toLowerCase().trim()).digest("hex").slice(0, 32);
      }

      const dup = await queryOne<{ id: number }>(
        `SELECT id FROM social_posts WHERE (platform = $1 AND "platformPostId" = $2) OR "postUrl" = $3 LIMIT 1`,
        [platform, platformPostId, postUrl],
      );
      if (dup) throw new ApiError(409, `Duplicate content detected: this URL has already been imported (Record #${dup.id}).`);

      const rawMediaType = inputString(data, "mediaType", 30) ?? (platform === "youtube" ? "video" : "image");
      const mediaType = ["image", "video", "carousel", "text"].includes(rawMediaType) ? rawMediaType : "text";
      const mediaUrl = inputString(data, "mediaUrl", 700);
      const thumbnailUrl = inputString(data, "thumbnailUrl", 700) ?? mediaUrl;
      const authorName = inputString(data, "authorName", 255) ?? "PTR Alumni Network";
      const websiteSection = inputString(data, "websiteSection", 50);
      if (websiteSection && !["gallery", "news", "videos", "homepage", "impact", "schools"].includes(websiteSection)) {
        throw new ApiError(400, "Invalid destination website section.");
      }
      const rawStatus = inputString(data, "websiteStatus", 30) ?? "pending";
      const websiteStatus = ["pending", "approved", "rejected", "published", "archived"].includes(rawStatus)
        ? rawStatus
        : "pending";
      const isApprovedNow = websiteStatus === "approved" || websiteStatus === "published";
      const publishedAt = data.publishedAt && !Number.isNaN(Date.parse(String(data.publishedAt)))
        ? new Date(String(data.publishedAt)).toISOString()
        : null;

      const inserted = await queryOne<{ id: number }>(
        `INSERT INTO social_posts
         ("accountId", platform, "platformPostId", "authorName", title, message, "mediaUrl", "mediaType", "thumbnailUrl", "embedUrl", "postUrl", category, tags, attribution, "schoolName", "publishedAt", "websiteStatus", "websiteSection", "displayOrder", "isFeatured", "approvedBy", "approvedAt", "updatedBy")
         VALUES (NULL,$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22) RETURNING id`,
        [
          platform,
          platformPostId,
          authorName,
          inputString(data, "title", 300),
          typeof data.message === "string" ? data.message.trim() : null,
          mediaUrl,
          mediaType,
          thumbnailUrl,
          inputString(data, "embedUrl", 700),
          postUrl,
          inputString(data, "category", 120),
          inputString(data, "tags", 500),
          inputString(data, "attribution", 255) ?? authorName,
          inputString(data, "schoolName", 255),
          publishedAt,
          websiteStatus,
          websiteSection,
          Number(data.displayOrder ?? 0) || 0,
          data.isFeatured ? 1 : 0,
          isApprovedNow ? user.id : null,
          isApprovedNow ? new Date().toISOString() : null,
          user.id,
        ],
      );
      const newId = Number(inserted!.id);
      await logAdminActivity(user.id, "social_import", "social_post", newId, `Imported ${platform}: ${String(data.title ?? postUrl)}`);
      res.status(201).json(
        await queryOne(
          `SELECT sp.*, COALESCE(sa."accountName", sp."authorName") AS "accountName", u.name AS "approverName"
           FROM social_posts sp LEFT JOIN social_accounts sa ON sp."accountId" = sa.id LEFT JOIN users u ON sp."approvedBy" = u.id
           WHERE sp.id = $1`,
          [newId],
        ),
      );
    }),
  );

  router.post(
    "/social/posts/reorder",
    adminOnly,
    asyncHandler(async (req, res) => {
      const items = (req.body as Record<string, unknown>)?.items;
      if (!Array.isArray(items)) throw new ApiError(400, "Expected items array.");
      for (const item of items) {
        if (item && typeof item === "object" && (item as Record<string, unknown>).id) {
          const it = item as Record<string, unknown>;
          await query(`UPDATE social_posts SET "displayOrder" = $1 WHERE id = $2`, [
            Number(it.displayOrder ?? 0) || 0,
            Number(it.id),
          ]);
        }
      }
      res.json({ success: true });
    }),
  );

  router.put(
    "/social/posts/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const postId = Number(req.params.id);
      const existing = await queryOne<Record<string, unknown>>("SELECT * FROM social_posts WHERE id = $1 LIMIT 1", [postId]);
      if (!existing) throw new ApiError(404, "Social post not found.");

      const data = (req.body ?? {}) as Record<string, unknown>;
      const websiteSection = "websiteSection" in data ? inputString(data, "websiteSection", 50) : (existing.websiteSection as string | null);
      if (websiteSection && !["gallery", "news", "videos", "homepage", "impact", "schools"].includes(websiteSection)) {
        throw new ApiError(400, "Invalid website section.");
      }
      let websiteStatus = "websiteStatus" in data ? inputString(data, "websiteStatus", 30) : String(existing.websiteStatus);
      if (!websiteStatus || !["pending", "approved", "rejected", "published", "archived"].includes(websiteStatus)) {
        websiteStatus = String(existing.websiteStatus);
      }
      const isApprovedNow = websiteStatus === "approved" || websiteStatus === "published";
      const publishedAt =
        "publishedAt" in data
          ? data.publishedAt && !Number.isNaN(Date.parse(String(data.publishedAt)))
            ? new Date(String(data.publishedAt)).toISOString()
            : null
          : existing.publishedAt;

      await query(
        `UPDATE social_posts
         SET title=$1, message=$2, "authorName"=$3, "mediaUrl"=$4, "mediaType"=$5, "thumbnailUrl"=$6, "embedUrl"=$7,
             "postUrl"=$8, category=$9, tags=$10, attribution=$11, "schoolName"=$12, "publishedAt"=$13,
             "websiteStatus"=$14, "websiteSection"=$15, "isFeatured"=$16, "displayOrder"=$17,
             "approvedBy"=$18, "approvedAt"=$19, "updatedBy"=$20, "updatedAt"=NOW()
         WHERE id=$21`,
        [
          "title" in data ? inputString(data, "title", 300) : existing.title,
          "message" in data ? String(data.message ?? "").trim() : existing.message,
          "authorName" in data ? inputString(data, "authorName", 255) : existing.authorName,
          "mediaUrl" in data ? inputString(data, "mediaUrl", 700) : existing.mediaUrl,
          "mediaType" in data ? inputString(data, "mediaType", 30) ?? existing.mediaType : existing.mediaType,
          "thumbnailUrl" in data ? inputString(data, "thumbnailUrl", 700) : existing.thumbnailUrl,
          "embedUrl" in data ? inputString(data, "embedUrl", 700) : existing.embedUrl,
          "postUrl" in data ? inputString(data, "postUrl", 700) : existing.postUrl,
          "category" in data ? inputString(data, "category", 120) : existing.category,
          "tags" in data ? inputString(data, "tags", 500) : existing.tags,
          "attribution" in data ? inputString(data, "attribution", 255) : existing.attribution,
          "schoolName" in data ? inputString(data, "schoolName", 255) : existing.schoolName,
          publishedAt,
          websiteStatus,
          websiteSection,
          "isFeatured" in data ? (data.isFeatured ? 1 : 0) : Number(existing.isFeatured ?? 0),
          "displayOrder" in data ? Number(data.displayOrder ?? 0) : Number(existing.displayOrder ?? 0),
          isApprovedNow ? existing.approvedBy || user.id : null,
          isApprovedNow ? existing.approvedAt || new Date().toISOString() : null,
          user.id,
          postId,
        ],
      );

      res.json(
        await queryOne(
          `SELECT sp.*, COALESCE(sa."accountName", sp."authorName") AS "accountName", u.name AS "approverName"
           FROM social_posts sp LEFT JOIN social_accounts sa ON sp."accountId" = sa.id LEFT JOIN users u ON sp."approvedBy" = u.id
           WHERE sp.id = $1`,
          [postId],
        ),
      );
    }),
  );

  router.delete(
    "/social/posts/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const postId = Number(req.params.id);
      await query("DELETE FROM social_posts WHERE id = $1", [postId]);
      await logAdminActivity(user.id, "social_delete", "social_post", postId, `Deleted social record #${postId}`);
      res.json({ success: true });
    }),
  );

  router.post(
    "/social/posts/:id/:action",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const postId = Number(req.params.id);
      const action = String(req.params.action ?? "");
      if (!["approve", "reject", "publish", "archive"].includes(action)) {
        throw new ApiError(400, "Invalid action.");
      }
      const post = await queryOne<Record<string, unknown>>("SELECT * FROM social_posts WHERE id = $1 LIMIT 1", [postId]);
      if (!post) throw new ApiError(404, "Social post not found.");

      let newStatus = "";
      if (action === "publish") {
        const section = inputString((req.body ?? {}) as Record<string, unknown>, "section", 50, true)!;
        if (!["gallery", "news", "videos", "homepage", "impact", "schools"].includes(section)) {
          throw new ApiError(400, "Invalid website section.");
        }
        newStatus = "published";
        await query(
          `UPDATE social_posts SET "websiteStatus"='published', "websiteSection"=$1, "approvedBy"=COALESCE("approvedBy", $2), "approvedAt"=COALESCE("approvedAt", NOW()), "updatedBy"=$3, "updatedAt"=NOW() WHERE id=$4`,
          [section, user.id, user.id, postId],
        );
      } else {
        newStatus = action === "approve" ? "approved" : action === "reject" ? "rejected" : "archived";
        const appByExpr = newStatus === "approved" ? `COALESCE("approvedBy", $2)` : `"approvedBy"`;
        const appAtExpr = newStatus === "approved" ? `COALESCE("approvedAt", NOW())` : `"approvedAt"`;
        await query(
          `UPDATE social_posts
           SET "websiteStatus"=$1,
               "approvedBy"=${appByExpr},
               "approvedAt"=${appAtExpr},
               "updatedBy"=$3, "updatedAt"=NOW()
           WHERE id=$4`,
          [newStatus, user.id, user.id, postId],
        );
      }

      if (newStatus === "approved" || newStatus === "published") {
        await notifyAdmins(
          `social_post_${newStatus}`,
          `Social post ${newStatus}`,
          `A social media post was ${newStatus} for website publishing.`,
          "/admin#social",
        );
      }
      res.json(
        await queryOne(
          `SELECT sp.*, COALESCE(sa."accountName", sp."authorName") AS "accountName", u.name AS "approverName"
           FROM social_posts sp LEFT JOIN social_accounts sa ON sp."accountId" = sa.id LEFT JOIN users u ON sp."approvedBy" = u.id
           WHERE sp.id = $1`,
          [postId],
        ),
      );
    }),
  );

  router.post(
    "/social/sync",
    adminOnly,
    asyncHandler(async (req, res) => {
      const accountId = (req.body as Record<string, unknown>)?.accountId ? Number((req.body as Record<string, unknown>).accountId) : null;
      const accounts = accountId
        ? await query<Record<string, unknown>>(`SELECT * FROM social_accounts WHERE id = $1 AND status = 'connected'`, [accountId])
        : await query<Record<string, unknown>>(`SELECT * FROM social_accounts WHERE status = 'connected'`);
      if (accountId && accounts.length === 0) throw new ApiError(404, "Connected account not found.");
      res.json({
        results: accounts.map((a) => ({
          accountId: a.id,
          platform: a.platform,
          status: "partial",
          imported: 0,
          message: "Use Import from Approved URL to curate verified posts directly.",
        })),
      });
    }),
  );

  router.get(
    "/social/sync-logs",
    adminOnly,
    asyncHandler(async (req, res) => {
      const limit = queryLimit(req, 50, 200);
      res.json(
        await query(
          `SELECT sync_log.*, sa."accountName", sa.platform AS "accountPlatform"
           FROM social_sync_logs sync_log
           JOIN social_accounts sa ON sync_log."accountId" = sa.id
           ORDER BY sync_log."startedAt" DESC LIMIT $1`,
          [limit],
        ),
      );
    }),
  );

  return router;
}
