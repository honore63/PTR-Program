import crypto from "crypto";
import path from "path";
import bcrypt from "bcryptjs";
import type { NextFunction, Request, Response } from "express";
import { jwtVerify, SignJWT } from "jose";
import type { PoolClient } from "pg";
import { query, queryOne, withTransaction } from "./db.js";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface AuthUser {
  id: number;
  name: string | null;
  username: string | null;
  email: string | null;
  loginMethod: string | null;
  role: "user" | "coordinator" | "mentor" | "editor" | "admin" | "super_admin";
  account_status: "active" | "inactive";
  account_type: "public" | "resident_teacher" | "admin";
  createdAt: string | Date;
  updatedAt: string | Date;
  lastSignedIn: string | Date;
}

export const SESSION_COOKIE = "ptrp_session";
export const LEGACY_SESSION_COOKIE = "webdev_app_session";

export const CMS_PAGE_SLUGS = [
  "home",
  "about",
  "network",
  "impact",
  "news",
  "gallery",
  "alumni",
  "resources",
  "partners",
  "contact",
  "team",
  "residents",
  "register-resident",
] as const;

export const ALLOWED_BANNER_SLUGS = [
  ...CMS_PAGE_SLUGS,
  "videos",
  "practices",
  "register-resident",
  "resident-portal",
  "community",
] as const;

export function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void,
) {
  return (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

export function isAdminRole(role: string | null | undefined): boolean {
  return role === "admin" || role === "super_admin";
}

export function isEditorOrAdminRole(role: string | null | undefined): boolean {
  return isAdminRole(role) || role === "editor";
}

export function getJwtSecret(): string {
  const secret = (
    process.env.JWT_SECRET ??
    process.env.MANUS_JWT_SECRET ??
    process.env.SESSION_SECRET ??
    ""
  ).trim();
  if (secret.length < 32) {
    throw new ApiError(503, "A session signing secret (JWT_SECRET) of at least 32 characters must be configured.");
  }
  return secret;
}

export function clientIp(req: Request): string {
  const xff = req.headers["x-forwarded-for"];
  if (typeof xff === "string" && xff.trim()) {
    return xff.split(",")[0]!.trim();
  }
  return req.ip || req.socket?.remoteAddress || "127.0.0.1";
}

export function computeIpHash(req: Request): string {
  return crypto.createHmac("sha256", getJwtSecret()).update(clientIp(req)).digest("hex");
}

export function isSecureRequest(req: Request): boolean {
  if (req.secure) return true;
  const proto = String(req.headers["x-forwarded-proto"] ?? "").toLowerCase();
  if (proto === "https") return true;
  if (process.env.VERCEL === "1" || process.env.NODE_ENV === "production") {
    const host = String(req.headers.host ?? "");
    return !host.startsWith("127.0.0.1") && !host.startsWith("localhost");
  }
  return false;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const sameSiteRaw = (process.env.COOKIE_SAMESITE ?? "Lax").trim().toLowerCase();
  const sameSite = sameSiteRaw === "strict" || sameSiteRaw === "none" ? sameSiteRaw : "lax";
  const secure = isSecureRequest(req);
  const opts = {
    httpOnly: true,
    sameSite: sameSite as "lax" | "strict" | "none",
    secure,
    path: "/",
  };
  res.cookie(SESSION_COOKIE, token, { ...opts, maxAge: 1000 * 60 * 60 * 24 * 30 });
  res.clearCookie(LEGACY_SESSION_COOKIE, opts);
}

export function clearSessionCookies(req: Request, res: Response): void {
  const sameSiteRaw = (process.env.COOKIE_SAMESITE ?? "Lax").trim().toLowerCase();
  const sameSite = sameSiteRaw === "strict" || sameSiteRaw === "none" ? sameSiteRaw : "lax";
  const secure = isSecureRequest(req);
  const opts = {
    httpOnly: true,
    sameSite: sameSite as "lax" | "strict" | "none",
    secure,
    path: "/",
  };
  res.clearCookie(SESSION_COOKIE, opts);
  res.clearCookie(LEGACY_SESSION_COOKIE, opts);
}

function parseCookieHeader(raw: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const part of raw.split(";")) {
    const idx = part.indexOf("=");
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export async function signSessionToken(user: {
  id: number;
  email?: string | null;
  role?: string | null;
  name?: string | null;
}): Promise<string> {
  const key = new TextEncoder().encode(getJwtSecret());
  return new SignJWT({
    uid: Number(user.id),
    email: user.email ?? "",
    role: user.role ?? "user",
    name: user.name ?? "",
  })
    .setProtectedHeader({ alg: "HS256", typ: "JWT" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(key);
}

export async function verifySessionFromReq(
  req: Request,
): Promise<{ uid?: number; openId?: string; email?: string } | null> {
  const parsedCookies = parseCookieHeader(String(req.headers.cookie ?? ""));
  let token = parsedCookies[SESSION_COOKIE] || parsedCookies[LEGACY_SESSION_COOKIE] || "";
  if (!token && req.headers.authorization) {
    const match = req.headers.authorization.match(/Bearer\s+(\S+)/i);
    if (match) token = match[1]!;
  }
  if (!token) return null;
  try {
    const key = new TextEncoder().encode(getJwtSecret());
    const { payload } = await jwtVerify(token, key, { algorithms: ["HS256"] });
    return {
      uid: typeof payload.uid === "number" ? payload.uid : Number(payload.uid || 0) || undefined,
      openId: typeof payload.openId === "string" ? payload.openId : undefined,
      email: typeof payload.email === "string" ? payload.email : undefined,
    };
  } catch {
    return null;
  }
}

export async function currentUser(req: Request, required = true): Promise<AuthUser | null> {
  const identity = await verifySessionFromReq(req);
  if (!identity) {
    if (required) throw new ApiError(401, "Please login.");
    return null;
  }
  let user: AuthUser | null = null;
  if (identity.uid && identity.uid > 0) {
    user = await queryOne<AuthUser>(
      `SELECT id, name, username, email, "loginMethod", role, account_status, account_type, "createdAt", "updatedAt", "lastSignedIn"
       FROM users WHERE id = $1 LIMIT 1`,
      [identity.uid],
    );
  } else if (identity.openId || identity.email) {
    user = await queryOne<AuthUser>(
      `SELECT id, name, username, email, "loginMethod", role, account_status, account_type, "createdAt", "updatedAt", "lastSignedIn"
       FROM users WHERE "openId" = $1 OR email = $2 LIMIT 1`,
      [identity.openId ?? "", identity.email ?? ""],
    );
  }

  if (user && user.account_status !== "active") {
    user = null;
  }
  if (!user && required) {
    throw new ApiError(401, "Account not found or inactive. Please log in again.");
  }
  return user;
}

export async function requireAdmin(req: Request): Promise<AuthUser> {
  const user = (await currentUser(req, true))!;
  if (!isAdminRole(user.role)) {
    throw new ApiError(403, "Administrator access required.");
  }
  return user;
}

export async function requireEditor(req: Request): Promise<AuthUser> {
  const user = (await currentUser(req, true))!;
  if (!isEditorOrAdminRole(user.role)) {
    throw new ApiError(403, "Editor or administrator access required.");
  }
  return user;
}

export async function userPortalSummary(user: { id: number; email?: string | null }) {
  const row = await queryOne<Record<string, unknown>>(
    `SELECT id, "userId", "fullName", email, "modelSchool", cohort, district, sector, "hostTtc", "photoUrl", status, "rejectionReason", "infoRequestNote", "pendingProfileChangesJson"
     FROM resident_teachers
     WHERE "userId" = $1 OR LOWER(email) = LOWER($2)
     ORDER BY (CASE WHEN "userId" = $3 THEN 0 ELSE 1 END) ASC, id DESC
     LIMIT 1`,
    [user.id, user.email ?? "", user.id],
  );
  if (!row) return null;
  return {
    id: Number(row.id),
    userId: row.userId ? Number(row.userId) : null,
    fullName: row.fullName,
    email: row.email,
    modelSchool: row.modelSchool,
    cohort: row.cohort,
    district: row.district,
    sector: row.sector,
    hostTtc: row.hostTtc,
    photoUrl: row.photoUrl,
    status: row.status,
    rejectionReason: row.rejectionReason,
    infoRequestNote: row.infoRequestNote,
    pendingProfileChanges: parseJsonSafe(row.pendingProfileChangesJson, null),
  };
}

export async function requireApprovedResident(req: Request): Promise<{
  user: AuthUser;
  resident: Record<string, unknown>;
}> {
  const user = (await currentUser(req, true))!;
  const resident = await queryOne<Record<string, unknown>>(
    `SELECT * FROM resident_teachers
     WHERE "userId" = $1 OR LOWER(email) = LOWER($2)
     ORDER BY (CASE WHEN "userId" = $3 THEN 0 ELSE 1 END) ASC, id DESC
     LIMIT 1`,
    [user.id, user.email ?? "", user.id],
  );
  if (!resident) {
    throw new ApiError(403, "Residents Portal access requires an approved PTRP resident teacher registration.");
  }
  const status = String(resident.status ?? "pending");
  if (status !== "approved" && status !== "published") {
    const messages: Record<string, string> = {
      draft: "Your resident registration is still in draft status and has not been approved yet.",
      pending: "Your resident application is awaiting administrator approval. Residents Portal access activates once approved.",
      under_review: "Your resident application is currently under administrator review.",
      rejected: `Your resident application was not approved.${resident.rejectionReason ? ` Reason: ${String(resident.rejectionReason)}` : ""}`,
      suspended: "Your Residents Portal access is currently suspended. Please contact an administrator.",
      unpublished: "Your resident portal profile is currently unpublished or deactivated. Please contact an administrator.",
    };
    throw new ApiError(403, messages[status] ?? "Your resident portal access is not active.");
  }
  if (!resident.userId) {
    await query('UPDATE resident_teachers SET "userId" = $1, "updatedAt" = NOW() WHERE id = $2', [
      user.id,
      Number(resident.id),
    ]);
    resident.userId = user.id;
  }
  return { user, resident };
}

export function inputString(
  data: Record<string, unknown>,
  key: string,
  maxLength: number,
  required = false,
): string | null {
  const val = data[key];
  if (val === undefined || val === null) {
    if (required) throw new ApiError(400, `Invalid ${key}.`);
    return null;
  }
  if (typeof val !== "string") {
    throw new ApiError(400, `Invalid ${key}.`);
  }
  const trimmed = val.trim();
  if (required && trimmed === "") {
    throw new ApiError(400, `Invalid ${key}.`);
  }
  if (trimmed.length > maxLength) {
    throw new ApiError(400, `Invalid ${key}.`);
  }
  return trimmed;
}

export function queryLimit(req: Request, def: number, max: number): number {
  const raw = Number(req.query.limit ?? def);
  if (Number.isInteger(raw) && raw > 0) {
    return Math.min(raw, max);
  }
  return def;
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export function cmsUrlIsValid(url: string): boolean {
  const trimmed = (url ?? "").trim();
  if (trimmed === "") return true;
  if (/^\/(?!\/)[^\s]*$/.test(trimmed)) return true;
  if (/^https?:\/\/[^\s]+$/i.test(trimmed)) return true;
  if (/^[a-zA-Z0-9._-]+\.(png|jpg|jpeg|webp|gif|svg)$/i.test(trimmed)) return true;
  return false;
}

export function cmsTextIsValid(
  obj: Record<string, unknown>,
  key: string,
  maxLength: number,
  required = false,
): boolean {
  const val = obj[key];
  if (val === undefined || val === null) return !required;
  if (typeof val !== "string") return false;
  if (required && val.trim() === "") return false;
  return val.length <= maxLength;
}

export function isPublicWebsiteSetting(key: string): boolean {
  return (
    [
      "siteName",
      "tagline",
      "logoUrl",
      "contactEmail",
      "contactPhone",
      "contactAddress",
      "footerText",
      "primaryColor",
      "accentColor",
      "metaTitle",
      "metaDescription",
      "galleryPerPage",
      "homeGalleryLimit",
      "homePeopleLimit",
    ].includes(key) || /^social\.(facebook|instagram|youtube|linkedin|x|tiktok|threads)$/.test(key)
  );
}

export function isSensitiveSettingKey(key: string): boolean {
  return /(?:password|secret|token|api[_-]?key|credential|smtp)/i.test(key);
}

export function parseJsonSafe<T>(raw: unknown, fallback: T): T {
  if (!raw || typeof raw !== "string") return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function generateFormReference(formType: string): string {
  const prefixMap: Record<string, string> = {
    resident_registration: "REG",
    alumni_membership: "ALM",
    contact_inquiry: "INQ",
    portal_profile: "MEM",
  };
  const clean = formType.replace(/[^a-zA-Z0-9]/g, "") || "FRM";
  const prefix = prefixMap[formType] ?? clean.slice(0, 4).toUpperCase();
  const rnd = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `PTRP-${prefix}-${new Date().getFullYear()}-${rnd}`;
}

export async function logAdminActivity(
  adminId: number,
  action: string,
  entityType: string,
  entityId: number | null,
  details: unknown = {},
): Promise<void> {
  try {
    const serialized = typeof details === "string" ? details : JSON.stringify(details);
    await query(
      'INSERT INTO admin_activity_logs ("adminId", action, "entityType", "entityId", details) VALUES ($1, $2, $3, $4, $5)',
      [adminId, action, entityType, entityId, serialized],
    );
  } catch {
    // Non-blocking audit logging
  }
}

export async function createNotification(
  userId: number,
  type: string,
  title: string,
  message: string,
  link: string | null = null,
): Promise<void> {
  try {
    await query(
      'INSERT INTO notifications ("userId", type, title, message, link) VALUES ($1, $2, $3, $4, $5)',
      [userId, type, title, message, link],
    );
  } catch {
    // Non-blocking notification
  }
}

export async function notifyAdmins(
  type: string,
  title: string,
  message: string,
  link: string | null = null,
): Promise<void> {
  try {
    const admins = await query<{ id: number }>(
      "SELECT id FROM users WHERE role IN ('admin', 'super_admin', 'editor') AND account_status = 'active'",
    );
    for (const admin of admins) {
      await createNotification(admin.id, type, title, message, link);
    }
  } catch {
    // Non-blocking notification
  }
}

function detectMimeFromBuffer(bytes: Buffer, claimedMime: string): boolean {
  if (bytes.length === 0) return false;
  if (claimedMime === "image/png") {
    return bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  }
  if (claimedMime === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (claimedMime === "image/gif") {
    const hdr = bytes.subarray(0, 6).toString("ascii");
    return hdr === "GIF87a" || hdr === "GIF89a";
  }
  if (claimedMime === "image/webp") {
    return bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP";
  }
  if (claimedMime === "image/svg+xml") {
    const text = bytes.subarray(0, 512).toString("utf8").toLowerCase();
    return text.includes("<svg");
  }
  if (claimedMime === "application/pdf") {
    return bytes.subarray(0, 5).toString("ascii") === "%PDF-";
  }
  if (
    claimedMime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    claimedMime === "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  ) {
    return bytes[0] === 0x50 && bytes[1] === 0x4b; // PK zip container
  }
  if (claimedMime === "application/msword" || claimedMime === "application/vnd.ms-powerpoint") {
    return (
      (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) ||
      (bytes[0] === 0x50 && bytes[1] === 0x4b)
    );
  }
  if (claimedMime === "video/mp4") {
    return bytes.subarray(4, 8).toString("ascii") === "ftyp";
  }
  if (claimedMime === "video/webm") {
    return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3;
  }
  if (claimedMime === "text/plain") {
    return !bytes.subarray(0, 512).includes(0x00);
  }
  return false;
}

export async function saveBase64Blob(opts: {
  prefix: string;
  filename: string;
  mimeType: string;
  size: number;
  base64: string;
  allowedMimes: string[];
}): Promise<{ storageKey: string; url: string; originalFilename: string; mimeType: string; size: number }> {
  const bytes = Buffer.from(opts.base64, "base64");
  if (!bytes || bytes.length !== opts.size || bytes.length > 10 * 1024 * 1024) {
    throw new ApiError(400, "Upload size validation failed (maximum 10 MB).");
  }
  if (!opts.allowedMimes.includes(opts.mimeType) || !detectMimeFromBuffer(bytes, opts.mimeType)) {
    throw new ApiError(400, "Unsupported or mismatched upload type.");
  }

  const cleanName = path.basename(opts.filename);
  const extRaw = path.extname(cleanName).replace(/^\./, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const storageKey = `${opts.prefix}${crypto.randomBytes(16).toString("hex")}${extRaw ? `.${extRaw}` : ""}`;

  await query(
    `INSERT INTO "mediaBlobs" ("storageKey", "mimeType", data) VALUES ($1, $2, $3)`,
    [storageKey, opts.mimeType, bytes],
  );

  return {
    storageKey,
    url: `/uploads/${encodeURIComponent(storageKey)}`,
    originalFilename: cleanName,
    mimeType: opts.mimeType,
    size: bytes.length,
  };
}

export async function registerResidentApplication(
  data: Record<string, unknown>,
  actorUser: AuthUser | null = null,
  requirePassword = false,
): Promise<Record<string, unknown>> {
  const fullName = String(data.fullName ?? "").trim();
  if (!fullName || fullName.length > 255) {
    throw new ApiError(400, "Full name is required.");
  }
  const email = String(data.email ?? "").trim().toLowerCase();
  if (!email || !isValidEmail(email)) {
    throw new ApiError(400, "Please provide a valid email address.");
  }
  const password = String(data.password ?? "");
  if (requirePassword && password.length < 8) {
    throw new ApiError(400, "Please create a portal password of at least 8 characters.");
  }
  if (password !== "" && password.length < 8) {
    throw new ApiError(400, "Password must be at least 8 characters long.");
  }

  const genderRaw = data.gender === "" || data.gender === undefined ? null : String(data.gender);
  if (genderRaw && !["male", "female", "other", "prefer_not_to_say"].includes(genderRaw)) {
    throw new ApiError(400, "Invalid gender value.");
  }

  const dob = String(data.dateOfBirth ?? "").trim();
  if (dob !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
    throw new ApiError(400, "Date of birth must be YYYY-MM-DD.");
  }

  const supportingDocs =
    Array.isArray(data.supportingDocs) && data.supportingDocs.length > 0
      ? JSON.stringify(data.supportingDocs)
      : null;

  const passwordHash = password !== "" ? await bcrypt.hash(password, 12) : null;

  const residentId = await withTransaction(async (client: PoolClient) => {
    const existingRt = await queryOne<{ id: number }>(
      "SELECT id FROM resident_teachers WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE",
      [email],
      client,
    );
    if (existingRt) {
      throw new ApiError(409, "A resident teacher registration with this email already exists.");
    }

    const existingUser = await queryOne<{ id: number; role: string }>(
      "SELECT id, role FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1 FOR UPDATE",
      [email],
      client,
    );

    let userId: number;
    if (existingUser) {
      if (isAdminRole(existingUser.role)) {
        throw new ApiError(409, "This email belongs to an administrator account.");
      }
      userId = existingUser.id;
      if (passwordHash) {
        await query(
          `UPDATE users SET name = $1, "passwordHash" = $2, account_type = 'resident_teacher', account_status = 'inactive', "updatedAt" = NOW() WHERE id = $3`,
          [fullName, passwordHash, userId],
          client,
        );
      } else {
        await query(
          `UPDATE users SET name = $1, account_type = 'resident_teacher', account_status = 'inactive', "updatedAt" = NOW() WHERE id = $2`,
          [fullName, userId],
          client,
        );
      }
    } else {
      const insertedUser = await queryOne<{ id: number }>(
        `INSERT INTO users (name, email, "passwordHash", role, account_status, account_type, "loginMethod")
         VALUES ($1, $2, $3, 'user', 'inactive', 'resident_teacher', 'local')
         RETURNING id`,
        [fullName, email, passwordHash],
        client,
      );
      userId = insertedUser!.id;
    }

    const opt = (key: string, max: number) => {
      const s = String(data[key] ?? "").trim().slice(0, max);
      return s || null;
    };

    const insertedRt = await queryOne<{ id: number }>(
      `INSERT INTO resident_teachers
       ("userId", "fullName", email, phone, gender, "dateOfBirth", district, sector, "modelSchool", "hostTtc", cohort, "participationYear", "teachingExperience", qualifications, position, "bestPractice", "bestPracticeDescription", subjects, skills, contributions, bio, "photoUrl", "supportingDocsJson", status, "isFeatured", "displayOrder")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,'pending',0,0)
       RETURNING id`,
      [
        userId,
        fullName,
        email,
        opt("phone", 64),
        genderRaw,
        dob || null,
        opt("district", 120),
        opt("sector", 120),
        opt("modelSchool", 255),
        opt("hostTtc", 160),
        opt("cohort", 80),
        opt("participationYear", 40),
        opt("teachingExperience", 120),
        opt("qualifications", 4000),
        opt("position", 255),
        opt("bestPractice", 255),
        opt("bestPracticeDescription", 5000),
        opt("subjects", 5000),
        opt("skills", 5000),
        opt("contributions", 5000),
        opt("bio", 5000),
        opt("photoUrl", 700),
        supportingDocs,
      ],
      client,
    );

    await query(
      `INSERT INTO resident_application_history ("residentTeacherId", "actorUserId", action, "fromStatus", "toStatus", note)
       VALUES ($1, $2, 'submitted', NULL, 'pending', 'Resident registration submitted; pending administrator review.')`,
      [insertedRt!.id, actorUser?.id ?? userId],
      client,
    );

    return insertedRt!.id;
  });

  await notifyAdmins(
    "resident_teacher_submission",
    "New resident teacher application",
    `${fullName} submitted a resident teacher application awaiting review.`,
    "/admin",
  );

  const created = await queryOne<Record<string, unknown>>(
    "SELECT * FROM resident_teachers WHERE id = $1 LIMIT 1",
    [residentId],
  );
  return created!;
}

export function sanitizePublicResident(row: Record<string, unknown>): Record<string, unknown> {
  const pf = parseJsonSafe<Record<string, unknown>>(row.publicFieldsJson, {});
  const out = { ...row };
  if (pf.showEmail === false) out.email = "";
  if (pf.showPhone === false) out.phone = null;
  if (pf.showPhoto === false) out.photoUrl = null;
  if (pf.showBio === false) out.bio = null;
  if (pf.showSchool === false) out.modelSchool = null;
  delete out.supportingDocsJson;
  delete out.pendingProfileChangesJson;
  delete out.rejectionReason;
  delete out.infoRequestNote;
  delete out.publicFieldsJson;
  return out;
}

export async function loadSubmissionAttachments(submissionId: number) {
  return query(
    `SELECT id, "submissionId", "formType", "fieldName", "originalFilename", url, "mimeType", size, "createdAt"
     FROM "formAttachments"
     WHERE "submissionId" = $1
     ORDER BY "createdAt" ASC, id ASC`,
    [submissionId],
  );
}

export async function linkFormAttachments(
  submissionId: number,
  attachmentIds: unknown[],
  ipHash: string | null,
  userId: number | null,
): Promise<void> {
  const cleanIds = Array.from(
    new Set(attachmentIds.map((v) => Number(v)).filter((id) => Number.isInteger(id) && id > 0)),
  );
  if (cleanIds.length === 0) return;

  const params: unknown[] = [submissionId, cleanIds, submissionId];
  let sql = `UPDATE "formAttachments"
             SET "submissionId" = $1
             WHERE id = ANY($2::int[]) AND ("submissionId" IS NULL OR "submissionId" = $3)`;
  if (userId !== null) {
    params.push(userId, ipHash ?? "");
    sql += ` AND ("uploadedBy" = $4 OR "ipHash" = $5)`;
  } else if (ipHash !== null) {
    params.push(ipHash);
    sql += ` AND "ipHash" = $4`;
  }
  await query(sql, params);
}

export function extractYouTubeVideoIdFromUrl(url: string): string | null {
  const m = url.match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/i);
  return m ? m[1]! : null;
}

export function detectSocialPlatformFromUrl(url: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("facebook.com") || host.includes("fb.watch") || host.includes("fb.com")) return "facebook";
    if (host.includes("instagram.com")) return "instagram";
    if (host.includes("tiktok.com")) return "tiktok";
    if (host.includes("x.com") || host.includes("twitter.com")) return "x";
  } catch {
    // ignore
  }
  return "website";
}
