import bcrypt from "bcryptjs";
import { Router, type NextFunction, type Request, type Response } from "express";
import { query, queryOne } from "./db.js";
import {
  ApiError,
  asyncHandler,
  inputString,
  isAdminRole,
  isValidEmail,
  logAdminActivity,
  requireAdmin,
} from "./helpers.js";

const adminOnly = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  await requireAdmin(req);
  next();
});

function toSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 120);
}

export function createAdminExtendedRouter(): Router {
  const router = Router();

  // =========================================================================
  // Dashboard Charts & Real DB Analytics (Admin Only)
  // =========================================================================
  router.get(
    "/dashboard-charts",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const kpisRow = await queryOne<Record<string, number>>(`
        SELECT
          (SELECT COUNT(*)::int FROM resident_teachers) AS "totalResidents",
          (SELECT COUNT(*)::int FROM resident_teachers WHERE status IN ('approved','published')) AS "approvedResidents",
          (SELECT COUNT(*)::int FROM resident_teachers WHERE status IN ('pending','under_review')) AS "pendingApplications",
          (SELECT COUNT(*)::int FROM coordinators) AS "totalCoordinators",
          (SELECT COUNT(*)::int FROM mentors) AS "totalMentors",
          (SELECT COUNT(*)::int FROM stakeholders) AS "totalStakeholders",
          (SELECT COUNT(*)::int FROM schools WHERE status <> 'archived') AS "totalSchools",
          (SELECT COUNT(*)::int FROM cohorts WHERE status = 'active') AS "activeCohorts",
          (SELECT COUNT(*)::int FROM resident_best_practices WHERE status = 'published') AS "publishedBestPractices",
          (SELECT COUNT(*)::int FROM "newsArticles") AS "totalArticles",
          ((SELECT COUNT(*)::int FROM "galleryItems") + (SELECT COUNT(*)::int FROM "mediaAssets"))::int AS "galleryMediaCount",
          (SELECT COUNT(*)::int FROM "formSubmissions" WHERE status IN ('submitted','under_review')) AS "pendingFormSubmissions",
          (SELECT COUNT(*)::int FROM "contactMessages" WHERE "readAt" IS NULL) AS "unreadMessages"
      `);

      const residentsBySchool = await query<{ name: string; count: number }>(`
        SELECT COALESCE(NULLIF(TRIM("modelSchool"), ''), 'Unassigned') AS name, COUNT(*)::int AS count
        FROM resident_teachers
        GROUP BY 1
        ORDER BY count DESC, name ASC
        LIMIT 12
      `);

      const residentsByDistrict = await query<{ name: string; count: number }>(`
        SELECT COALESCE(NULLIF(TRIM(district), ''), 'Unspecified') AS name, COUNT(*)::int AS count
        FROM resident_teachers
        GROUP BY 1
        ORDER BY count DESC, name ASC
        LIMIT 12
      `);

      const residentsByCohort = await query<{ name: string; count: number }>(`
        SELECT COALESCE(NULLIF(TRIM(cohort), ''), 'Unassigned') AS name, COUNT(*)::int AS count
        FROM resident_teachers
        GROUP BY 1
        ORDER BY count DESC, name ASC
      `);

      const genderDistribution = await query<{ name: string; count: number }>(`
        SELECT COALESCE(NULLIF(TRIM(gender), ''), 'not_specified') AS name, COUNT(*)::int AS count
        FROM resident_teachers
        GROUP BY 1
        ORDER BY count DESC
      `);

      const applicationStatusStats = await query<{ status: string; count: number }>(`
        SELECT status, COUNT(*)::int AS count
        FROM resident_teachers
        GROUP BY status
        ORDER BY count DESC
      `);

      const bestPracticesByCategory = await query<{ name: string; count: number }>(`
        SELECT COALESCE(NULLIF(TRIM(category), ''), 'General') AS name, COUNT(*)::int AS count
        FROM resident_best_practices
        GROUP BY 1
        ORDER BY count DESC
      `);

      const participationTrends = await query<{ month: string; registrations: number }>(`
        SELECT TO_CHAR(DATE_TRUNC('month', "createdAt"), 'YYYY-MM') AS month, COUNT(*)::int AS registrations
        FROM resident_teachers
        GROUP BY 1
        ORDER BY 1 ASC
        LIMIT 12
      `);

      const recentRegistrations = await query(`
        SELECT id, "fullName", email, "modelSchool", district, cohort, status, "photoUrl", "submittedAt", "createdAt"
        FROM resident_teachers
        ORDER BY "submittedAt" DESC NULLS LAST, id DESC
        LIMIT 6
      `);

      const recentActions = await query(`
        SELECT al.id, al.action, al."entityType", al."entityId", al.details, al."createdAt",
               u.name AS "adminName", u.email AS "adminEmail"
        FROM admin_activity_logs al
        LEFT JOIN users u ON al."adminId" = u.id
        ORDER BY al."createdAt" DESC
        LIMIT 8
      `);

      res.json({
        kpis: kpisRow ?? {},
        residentsBySchool,
        residentsByDistrict,
        residentsByCohort,
        genderDistribution,
        applicationStatusStats,
        bestPracticesByCategory,
        participationTrends,
        recentRegistrations,
        recentActions,
      });
    }),
  );

  // =========================================================================
  // Cohorts Management CRUD
  // =========================================================================
  router.get(
    "/cohorts",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(`
          SELECT c.*,
                 (SELECT COUNT(*)::int FROM resident_teachers rt WHERE LOWER(COALESCE(rt.cohort, '')) = LOWER(c.name)) AS "residentCount"
          FROM cohorts c
          ORDER BY c."startDate" DESC NULLS LAST, c.id DESC
        `),
      );
    }),
  );

  router.post(
    "/cohorts",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const name = inputString(data, "name", 120, true)!;
      const yearRange = inputString(data, "yearRange", 80);
      const hostTtcs = inputString(data, "hostTtcs", 255);
      const description = inputString(data, "description", 4000);
      const startDate = inputString(data, "startDate", 32);
      const endDate = inputString(data, "endDate", 32);
      const status = String(data.status ?? "active");
      if (!["planned", "active", "completed", "archived"].includes(status)) {
        throw new ApiError(400, "Invalid cohort status.");
      }

      let row: Record<string, unknown> | null = null;
      if (id > 0) {
        row = await queryOne(
          `UPDATE cohorts
           SET name=$1, "yearRange"=$2, "hostTtcs"=$3, description=$4, "startDate"=$5, "endDate"=$6, status=$7, "updatedAt"=NOW()
           WHERE id=$8 RETURNING *`,
          [name, yearRange, hostTtcs, description, startDate, endDate, status, id],
        );
        await logAdminActivity(actor.id, "updated_cohort", "cohorts", id, { name, status });
      } else {
        row = await queryOne(
          `INSERT INTO cohorts (name, "yearRange", "hostTtcs", description, "startDate", "endDate", status)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING *`,
          [name, yearRange, hostTtcs, description, startDate, endDate, status],
        );
        await logAdminActivity(actor.id, "created_cohort", "cohorts", Number(row!.id), { name });
      }
      res.json(row);
    }),
  );

  router.delete(
    "/cohorts/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM cohorts WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_cohort", "cohorts", id, {});
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Stakeholder Categories & Stakeholders CRUD
  // =========================================================================
  router.get(
    "/stakeholder-categories",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(`
          SELECT sc.*,
                 (SELECT COUNT(*)::int FROM stakeholders s WHERE s."categoryId" = sc.id) AS "memberCount"
          FROM stakeholder_categories sc
          ORDER BY sc."displayOrder" ASC, sc.name ASC
        `),
      );
    }),
  );

  router.post(
    "/stakeholder-categories",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const name = inputString(data, "name", 160, true)!;
      const slug = toSlug(inputString(data, "slug", 120) || name);
      if (!slug) throw new ApiError(400, "Valid category name or slug is required.");
      const description = inputString(data, "description", 2000);
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const isVisible = "isVisible" in data ? (data.isVisible ? 1 : 0) : 1;

      let row: Record<string, unknown> | null = null;
      if (id > 0) {
        row = await queryOne(
          `UPDATE stakeholder_categories SET slug=$1, name=$2, description=$3, "displayOrder"=$4, "isVisible"=$5 WHERE id=$6 RETURNING *`,
          [slug, name, description, displayOrder, isVisible, id],
        );
      } else {
        row = await queryOne(
          `INSERT INTO stakeholder_categories (slug, name, description, "displayOrder", "isVisible") VALUES ($1,$2,$3,$4,$5) RETURNING *`,
          [slug, name, description, displayOrder, isVisible],
        );
      }
      await logAdminActivity(actor.id, "saved_stakeholder_category", "stakeholder_categories", Number(row!.id), { name, slug });
      res.json(row);
    }),
  );

  router.delete(
    "/stakeholder-categories/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM stakeholder_categories WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_stakeholder_category", "stakeholder_categories", id, {});
      res.json({ success: true });
    }),
  );

  router.get(
    "/stakeholders",
    adminOnly,
    asyncHandler(async (req, res) => {
      const categoryId = Number(req.query.categoryId ?? 0) || 0;
      const status = String(req.query.status ?? "").trim();
      const search = String(req.query.search ?? "").trim();
      const conditions: string[] = [];
      const params: unknown[] = [];
      let p = 1;
      if (categoryId > 0) {
        conditions.push(`s."categoryId" = $${p++}`);
        params.push(categoryId);
      }
      if (status && status !== "all") {
        conditions.push(`s.status = $${p++}`);
        params.push(status);
      }
      if (search) {
        conditions.push(`(s."fullName" ILIKE $${p} OR s.organization ILIKE $${p} OR s.position ILIKE $${p} OR s.district ILIKE $${p})`);
        params.push(`%${search}%`);
        p++;
      }
      const where = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      res.json(
        await query(
          `SELECT s.*, sc.name AS "categoryName", sc.slug AS "categorySlug",
                  u.email AS "accountEmail", u.account_status AS "accountStatus", u.role AS "accountRole"
           FROM stakeholders s
           LEFT JOIN stakeholder_categories sc ON s."categoryId" = sc.id
           LEFT JOIN users u ON s."userId" = u.id
           ${where}
           ORDER BY COALESCE(sc."displayOrder", 99) ASC, s."displayOrder" ASC, s."fullName" ASC`,
          params,
        ),
      );
    }),
  );

  router.post(
    "/stakeholders",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const fullName = inputString(data, "fullName", 255, true)!;
      const categoryId = data.categoryId ? Number(data.categoryId) : null;
      const position = inputString(data, "position", 255);
      const organization = inputString(data, "organization", 255);
      const district = inputString(data, "district", 120);
      const email = inputString(data, "email", 320);
      const phone = inputString(data, "phone", 64);
      const photoUrl = inputString(data, "photoUrl", 700);
      const bio = inputString(data, "bio", 5000);
      const achievements = inputString(data, "achievements", 5000);
      const expertise = inputString(data, "expertise", 2000);
      const appointmentPeriod = inputString(data, "appointmentPeriod", 120);
      const publicVisible = "publicVisible" in data ? (data.publicVisible ? 1 : 0) : 1;
      const displayOrder = Number.isFinite(Number(data.displayOrder)) ? Math.round(Number(data.displayOrder)) : 0;
      const status = String(data.status ?? "published");
      if (!["draft", "pending_review", "approved", "published", "unpublished", "archived"].includes(status)) {
        throw new ApiError(400, "Invalid stakeholder status.");
      }
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";

      let rowId = id;
      if (id > 0) {
        await query(
          `UPDATE stakeholders
           SET "categoryId"=$1, "fullName"=$2, position=$3, organization=$4, district=$5, email=$6, phone=$7,
               "photoUrl"=$8, bio=$9, achievements=$10, expertise=$11, "appointmentPeriod"=$12, "publicVisible"=$13,
               status=$14, "displayOrder"=$15, "archivedAt"=${archivedExpr}, "updatedAt"=NOW()
           WHERE id=$16`,
          [categoryId, fullName, position, organization, district, email, phone, photoUrl, bio, achievements, expertise, appointmentPeriod, publicVisible, status, displayOrder, id],
        );
      } else {
        const ins = await queryOne<{ id: number }>(
          `INSERT INTO stakeholders
           ("categoryId", "fullName", position, organization, district, email, phone, "photoUrl", bio, achievements, expertise, "appointmentPeriod", "publicVisible", status, "displayOrder", "archivedAt")
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,${archivedExpr}) RETURNING id`,
          [categoryId, fullName, position, organization, district, email, phone, photoUrl, bio, achievements, expertise, appointmentPeriod, publicVisible, status, displayOrder],
        );
        rowId = Number(ins!.id);
      }

      await logAdminActivity(actor.id, id > 0 ? "updated_stakeholder" : "created_stakeholder", "stakeholders", rowId, { fullName, status });
      res.json(
        await queryOne(
          `SELECT s.*, sc.name AS "categoryName", sc.slug AS "categorySlug",
                  u.email AS "accountEmail", u.account_status AS "accountStatus", u.role AS "accountRole"
           FROM stakeholders s
           LEFT JOIN stakeholder_categories sc ON s."categoryId" = sc.id
           LEFT JOIN users u ON s."userId" = u.id
           WHERE s.id = $1 LIMIT 1`,
          [rowId],
        ),
      );
    }),
  );

  router.patch(
    "/stakeholders/:id/status",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      const status = String((req.body as Record<string, unknown>)?.status ?? "");
      if (!["draft", "pending_review", "approved", "published", "unpublished", "archived"].includes(status)) {
        throw new ApiError(400, "Invalid stakeholder status.");
      }
      const archivedExpr = status === "archived" ? "NOW()" : "NULL";
      const updated = await queryOne(
        `UPDATE stakeholders SET status=$1, "archivedAt"=${archivedExpr}, "updatedAt"=NOW() WHERE id=$2 RETURNING *`,
        [status, id],
      );
      await logAdminActivity(actor.id, "status_changed_stakeholder", "stakeholders", id, { status });
      res.json(updated ?? { success: true });
    }),
  );

  router.delete(
    "/stakeholders/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM stakeholders WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_stakeholder", "stakeholders", id, {});
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Mentorship Assignments CRUD
  // =========================================================================
  router.get(
    "/mentorships",
    adminOnly,
    asyncHandler(async (_req, res) => {
      res.json(
        await query(`
          SELECT ma.*,
                 m."fullName" AS "mentorName", m.organization AS "mentorOrg",
                 rt."fullName" AS "residentName", rt."modelSchool" AS "residentSchool"
          FROM mentorship_assignments ma
          JOIN mentors m ON ma."mentorId" = m.id
          JOIN resident_teachers rt ON ma."residentTeacherId" = rt.id
          ORDER BY ma."assignedAt" DESC, ma.id DESC
        `),
      );
    }),
  );

  router.post(
    "/mentorships",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const id = Number(data.id ?? 0) || 0;
      const mentorId = Number(data.mentorId ?? 0) || 0;
      const residentTeacherId = Number(data.residentTeacherId ?? 0) || 0;
      if (!mentorId || !residentTeacherId) {
        throw new ApiError(400, "Both a mentor and a resident teacher are required.");
      }
      const schoolName = inputString(data, "schoolName", 255);
      const cohort = inputString(data, "cohort", 80);
      const focusArea = inputString(data, "focusArea", 255);
      const activitiesNotes = inputString(data, "activitiesNotes", 5000);
      const achievements = inputString(data, "achievements", 5000);
      const status = String(data.status ?? "active");
      if (!["active", "completed", "paused"].includes(status)) {
        throw new ApiError(400, "Invalid mentorship assignment status.");
      }

      let rowId = id;
      if (id > 0) {
        await query(
          `UPDATE mentorship_assignments
           SET "mentorId"=$1, "residentTeacherId"=$2, "schoolName"=$3, cohort=$4, "focusArea"=$5, "activitiesNotes"=$6, achievements=$7, status=$8, "updatedAt"=NOW()
           WHERE id=$9`,
          [mentorId, residentTeacherId, schoolName, cohort, focusArea, activitiesNotes, achievements, status, id],
        );
      } else {
        const ins = await queryOne<{ id: number }>(
          `INSERT INTO mentorship_assignments ("mentorId", "residentTeacherId", "schoolName", cohort, "focusArea", "activitiesNotes", achievements, status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [mentorId, residentTeacherId, schoolName, cohort, focusArea, activitiesNotes, achievements, status],
        );
        rowId = Number(ins!.id);
      }
      await logAdminActivity(actor.id, id > 0 ? "updated_mentorship" : "created_mentorship", "mentorship_assignments", rowId, {
        mentorId,
        residentTeacherId,
      });
      res.json(
        await queryOne(
          `SELECT ma.*, m."fullName" AS "mentorName", m.organization AS "mentorOrg",
                  rt."fullName" AS "residentName", rt."modelSchool" AS "residentSchool"
           FROM mentorship_assignments ma
           JOIN mentors m ON ma."mentorId" = m.id
           JOIN resident_teachers rt ON ma."residentTeacherId" = rt.id
           WHERE ma.id = $1 LIMIT 1`,
          [rowId],
        ),
      );
    }),
  );

  router.delete(
    "/mentorships/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const id = Number(req.params.id);
      await query("DELETE FROM mentorship_assignments WHERE id = $1", [id]);
      await logAdminActivity(actor.id, "deleted_mentorship", "mentorship_assignments", id, {});
      res.json({ success: true });
    }),
  );

  // =========================================================================
  // Independent Public Profile <-> Login Account Linker
  // Never elevates a profile into an admin account automatically!
  // =========================================================================
  router.post(
    "/people/link-account",
    adminOnly,
    asyncHandler(async (req, res) => {
      const actor = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const entityType = String(data.entityType ?? "");
      const entityId = Number(data.entityId ?? 0) || 0;
      const mode = String(data.mode ?? "");

      const tableMap: Record<string, string> = {
        resident_teachers: "resident_teachers",
        coordinators: "coordinators",
        mentors: "mentors",
        stakeholders: "stakeholders",
      };
      const table = tableMap[entityType];
      if (!table || !entityId) {
        throw new ApiError(400, "Valid profile entityType and entityId are required.");
      }

      const profile = await queryOne<Record<string, unknown>>(
        `SELECT * FROM ${table} WHERE id = $1 LIMIT 1`,
        [entityId],
      );
      if (!profile) throw new ApiError(404, "Profile record not found.");

      if (mode === "unlink") {
        await query(`UPDATE ${table} SET "userId" = NULL, "updatedAt" = NOW() WHERE id = $1`, [entityId]);
        await logAdminActivity(actor.id, "unlinked_profile_account", table, entityId, {});
        res.json({ success: true, userId: null });
        return;
      }

      if (mode === "toggle_access") {
        const uid = profile.userId ? Number(profile.userId) : 0;
        if (!uid) throw new ApiError(400, "No login account is linked to this profile.");
        const targetUser = await queryOne<{ role: string }>("SELECT role FROM users WHERE id = $1 LIMIT 1", [uid]);
        if (!targetUser) throw new ApiError(404, "Linked user account not found.");
        if (isAdminRole(targetUser.role) && actor.role !== "super_admin") {
          throw new ApiError(403, "Only a super administrator can toggle access on an admin account.");
        }
        const nextStatus = data.account_status === "inactive" ? "inactive" : "active";
        await query(`UPDATE users SET account_status = $1, "updatedAt" = NOW() WHERE id = $2`, [nextStatus, uid]);
        await logAdminActivity(actor.id, "toggled_linked_account_access", table, entityId, {
          userId: uid,
          account_status: nextStatus,
        });
        res.json({ success: true, userId: uid, account_status: nextStatus });
        return;
      }

      if (mode === "link_existing") {
        const existingEmail = inputString(data, "email", 320);
        const existingId = Number(data.userId ?? 0) || 0;
        const userRow = existingId > 0
          ? await queryOne<{ id: number; email: string; role: string; account_status: string }>(
              "SELECT id, email, role, account_status FROM users WHERE id = $1 LIMIT 1",
              [existingId],
            )
          : existingEmail
            ? await queryOne<{ id: number; email: string; role: string; account_status: string }>(
                "SELECT id, email, role, account_status FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1",
                [existingEmail],
              )
            : null;
        if (!userRow) throw new ApiError(404, "Existing user account not found.");
        if (isAdminRole(userRow.role) && actor.role !== "super_admin") {
          throw new ApiError(403, "Only a super administrator can link an administrator account.");
        }
        await query(`UPDATE ${table} SET "userId" = $1, "updatedAt" = NOW() WHERE id = $2`, [userRow.id, entityId]);
        await logAdminActivity(actor.id, "linked_profile_account", table, entityId, { userId: userRow.id });
        res.json({ success: true, user: userRow });
        return;
      }

      if (mode === "create_login") {
        const email = (inputString(data, "email", 320) || String(profile.email ?? "")).trim().toLowerCase();
        if (!email || !isValidEmail(email)) throw new ApiError(400, "Valid email address is required for login creation.");
        const password = String(data.password ?? "");
        if (password.length < 8) throw new ApiError(400, "Password must be at least 8 characters long.");

        const requestedRole = String(data.role ?? (entityType === "coordinators" ? "coordinator" : entityType === "mentors" ? "mentor" : "user"));
        // Strict safeguard: profile creation MUST NOT escalate to admin/super_admin unless created explicitly in Users & Roles
        const allowedNonAdminRoles = ["user", "coordinator", "mentor", "editor"];
        if (!allowedNonAdminRoles.includes(requestedRole)) {
          throw new ApiError(400, "Only user, coordinator, mentor, or editor roles can be provisioned from a profile.");
        }

        const dup = await queryOne("SELECT id FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1", [email]);
        if (dup) throw new ApiError(409, "An account with this email already exists. Use 'Link Existing Account' instead.");

        const hash = await bcrypt.hash(password, 12);
        const accStatus = data.account_status === "inactive" ? "inactive" : "active";
        const accType = entityType === "resident_teachers" ? "resident_teacher" : "public";
        const inserted = await queryOne<{ id: number; email: string; role: string; account_status: string }>(
          `INSERT INTO users (name, email, "passwordHash", role, account_status, account_type, "loginMethod")
           VALUES ($1,$2,$3,$4,$5,$6,'local')
           RETURNING id, email, role, account_status`,
          [String(profile.fullName ?? email), email, hash, requestedRole, accStatus, accType],
        );
        await query(`UPDATE ${table} SET "userId" = $1, "updatedAt" = NOW() WHERE id = $2`, [inserted!.id, entityId]);
        await logAdminActivity(actor.id, "created_linked_login", table, entityId, {
          userId: inserted!.id,
          role: requestedRole,
          account_status: accStatus,
        });
        res.status(201).json({ success: true, user: inserted });
        return;
      }

      throw new ApiError(400, "Unsupported link mode.");
    }),
  );

  return router;
}
