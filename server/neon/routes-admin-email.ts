import { Router } from "express";
import nodemailer from "nodemailer";
import { query, queryOne } from "./db.js";
import {
  ApiError,
  asyncHandler,
  inputString,
  isValidEmail,
  logAdminActivity,
  requireAdmin,
} from "./helpers.js";

export const DEFAULT_SENDER_EMAIL = "primaryteachingteacher100@gmail.com";

type EmailConfigInternal = {
  senderEmail: string;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpPass: string;
};

async function getEmailConfig(): Promise<EmailConfigInternal> {
  const rows = await query<{ settingKey: string; settingValue: string }>(
    `SELECT "settingKey", "settingValue"
     FROM "websiteSettings"
     WHERE "settingKey" IN ('smtpSenderEmail', 'smtpHost', 'smtpPort', 'smtpUser', 'smtpAppPassword')`,
  );
  const map = new Map(rows.map((r) => [r.settingKey, r.settingValue ?? ""]));

  const senderEmail =
    map.get("smtpSenderEmail")?.trim() ||
    process.env.SMTP_FROM?.trim() ||
    process.env.SMTP_USER?.trim() ||
    DEFAULT_SENDER_EMAIL;
  const smtpHost = map.get("smtpHost")?.trim() || process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const rawPort = Number(map.get("smtpPort") || process.env.SMTP_PORT || 465);
  const smtpPort = Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 465;
  const smtpUser = map.get("smtpUser")?.trim() || process.env.SMTP_USER?.trim() || senderEmail;
  const smtpPass = map.get("smtpAppPassword")?.trim() || process.env.SMTP_PASS?.trim() || "";

  return { senderEmail, smtpHost, smtpPort, smtpUser, smtpPass };
}

async function upsertSetting(key: string, value: string, userId: number) {
  await query(
    `INSERT INTO "websiteSettings" ("settingKey", "settingValue", "updatedBy", "updatedAt")
     VALUES ($1, $2, $3, NOW())
     ON CONFLICT ("settingKey")
     DO UPDATE SET "settingValue" = EXCLUDED."settingValue", "updatedBy" = EXCLUDED."updatedBy", "updatedAt" = NOW()`,
    [key, value, userId],
  );
}

async function deliverViaSmtp(
  cfg: EmailConfigInternal,
  senderEmail: string,
  recipients: string[],
  subject: string,
  body: string,
): Promise<{ status: "sent" | "queued" | "failed"; error: string | null }> {
  if (!cfg.smtpPass) {
    return {
      status: "queued",
      error:
        "Gmail SMTP App Password is not configured yet. Saved in Communication Log — configure your Gmail App Password or click 'Open in Gmail' to send immediately.",
    };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: cfg.smtpHost,
      port: cfg.smtpPort,
      secure: cfg.smtpPort === 465,
      auth: {
        user: cfg.smtpUser || senderEmail,
        pass: cfg.smtpPass,
      },
    });

    await transporter.sendMail({
      from: `PTR Alumni Network <${senderEmail}>`,
      replyTo: senderEmail,
      to: recipients.length === 1 ? recipients[0] : senderEmail,
      bcc: recipients.length > 1 ? recipients : undefined,
      subject,
      text: body,
    });

    return { status: "sent", error: null };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "SMTP delivery failed.";
    return { status: "failed", error: message.slice(0, 480) };
  }
}

export function createAdminEmailRouter() {
  const router = Router();
  const adminOnly = asyncHandler(async (req, _res, next) => {
    await requireAdmin(req);
    next();
  });

  router.get(
    "/email/overview",
    adminOnly,
    asyncHandler(async (_req, res) => {
      const cfg = await getEmailConfig();
      const [contacts, outboundEmails, residents, coordinators, mentors, contactSenders] = await Promise.all([
        query(`SELECT id, name, email, "groupLabel", notes, "createdAt" FROM "emailContacts" ORDER BY "createdAt" DESC`),
        query(
          `SELECT id, "senderEmail", "recipientEmails", subject, body, "recipientGroup", "deliveryStatus", "deliveryError", "createdAt"
           FROM "outboundEmails"
           ORDER BY "createdAt" DESC
           LIMIT 50`,
        ),
        query<{ name: string; email: string }>(
          `SELECT COALESCE("fullName", 'Resident') AS name, email FROM resident_teachers WHERE email IS NOT NULL AND TRIM(email) <> ''`,
        ),
        query<{ name: string; email: string }>(
          `SELECT COALESCE("fullName", 'Coordinator') AS name, email FROM coordinators WHERE email IS NOT NULL AND TRIM(email) <> ''`,
        ),
        query<{ name: string; email: string }>(
          `SELECT COALESCE("fullName", 'Mentor') AS name, email FROM mentors WHERE email IS NOT NULL AND TRIM(email) <> ''`,
        ),
        query<{ name: string; email: string }>(
          `SELECT DISTINCT ON (LOWER("senderEmail")) COALESCE("senderName", 'Visitor') AS name, "senderEmail" AS email FROM "contactMessages" WHERE "senderEmail" IS NOT NULL AND TRIM("senderEmail") <> ''`,
        ),
      ]);

      const seen = new Set<string>();
      const directoryRecipients: Array<{ name: string; email: string; category: string }> = [];
      const pushList = (rows: Array<{ name: string; email: string }>, category: string) => {
        for (const r of rows) {
          const clean = (r.email || "").trim().toLowerCase();
          if (!clean || !isValidEmail(clean) || seen.has(clean)) continue;
          seen.add(clean);
          directoryRecipients.push({ name: (r.name || clean).trim(), email: clean, category });
        }
      };

      pushList(coordinators, "Coordinator");
      pushList(mentors, "Mentor");
      pushList(residents, "Resident");
      pushList(contactSenders, "Contact Inbox");

      res.json({
        config: {
          senderEmail: cfg.senderEmail,
          smtpHost: cfg.smtpHost,
          smtpPort: cfg.smtpPort,
          smtpUser: cfg.smtpUser,
          hasPassword: Boolean(cfg.smtpPass),
        },
        contacts,
        outboundEmails,
        directoryRecipients,
      });
    }),
  );

  router.put(
    "/email/config",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const senderEmail = inputString(data, "senderEmail", 320) || DEFAULT_SENDER_EMAIL;
      if (!isValidEmail(senderEmail)) throw new ApiError(400, "Enter a valid sender email address.");
      const smtpHost = inputString(data, "smtpHost", 180) || "smtp.gmail.com";
      const smtpPort = Number(data.smtpPort ?? 465);
      if (!Number.isFinite(smtpPort) || smtpPort < 1 || smtpPort > 65535) {
        throw new ApiError(400, "Enter a valid SMTP port (e.g. 465 or 587).");
      }
      const smtpUser = inputString(data, "smtpUser", 320) || senderEmail;
      const smtpAppPassword = typeof data.smtpAppPassword === "string" ? data.smtpAppPassword.trim() : "";

      await Promise.all([
        upsertSetting("smtpSenderEmail", senderEmail, user.id),
        upsertSetting("smtpHost", smtpHost, user.id),
        upsertSetting("smtpPort", String(Math.round(smtpPort)), user.id),
        upsertSetting("smtpUser", smtpUser, user.id),
      ]);

      if (data.clearPassword === true) {
        await upsertSetting("smtpAppPassword", "", user.id);
      } else if (smtpAppPassword) {
        await upsertSetting("smtpAppPassword", smtpAppPassword, user.id);
      }

      await logAdminActivity(user.id, "updated_email_config", "website_settings", 0, {
        senderEmail,
        smtpHost,
        smtpPort,
      });

      const updated = await getEmailConfig();
      res.json({
        senderEmail: updated.senderEmail,
        smtpHost: updated.smtpHost,
        smtpPort: updated.smtpPort,
        smtpUser: updated.smtpUser,
        hasPassword: Boolean(updated.smtpPass),
      });
    }),
  );

  router.post(
    "/email/contacts",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const email = (inputString(data, "email", 320, true) ?? "").toLowerCase();
      if (!isValidEmail(email)) throw new ApiError(400, "Please enter a valid email address.");
      const name = inputString(data, "name", 160);
      const groupLabel = inputString(data, "groupLabel", 80) || "Custom";
      const notes = inputString(data, "notes", 1000);

      const row = await queryOne(
        `INSERT INTO "emailContacts" (name, email, "groupLabel", notes, "createdBy")
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (email)
         DO UPDATE SET name = COALESCE(EXCLUDED.name, "emailContacts".name),
                       "groupLabel" = EXCLUDED."groupLabel",
                       notes = COALESCE(EXCLUDED.notes, "emailContacts".notes),
                       "updatedAt" = NOW()
         RETURNING *`,
        [name, email, groupLabel, notes, user.id],
      );
      await logAdminActivity(user.id, "saved_email_contact", "email_contact", Number(row!.id), { email, groupLabel });
      res.json(row);
    }),
  );

  router.delete(
    "/email/contacts/:id",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const id = Number(req.params.id);
      const deleted = await queryOne(`DELETE FROM "emailContacts" WHERE id = $1 RETURNING id, email`, [id]);
      if (!deleted) throw new ApiError(404, "Email contact not found.");
      await logAdminActivity(user.id, "deleted_email_contact", "email_contact", id, { email: deleted.email });
      res.json({ success: true });
    }),
  );

  router.post(
    "/email/send",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const data = (req.body ?? {}) as Record<string, unknown>;
      const rawRecipients = Array.isArray(data.recipients)
        ? data.recipients
        : typeof data.recipients === "string"
          ? data.recipients.split(/[,;\n]+/)
          : [];
      const recipients = Array.from(
        new Set(rawRecipients.map((r) => String(r ?? "").trim().toLowerCase()).filter((r) => isValidEmail(r))),
      );
      if (recipients.length === 0) {
        throw new ApiError(400, "Add at least one valid recipient email address.");
      }

      const subject = inputString(data, "subject", 255, true)!;
      const body = inputString(data, "body", 20000, true)!;
      const recipientGroup = inputString(data, "recipientGroup", 80) || "Custom";

      const cfg = await getEmailConfig();
      const requestedSender = inputString(data, "senderEmail", 320);
      const senderEmail = requestedSender && isValidEmail(requestedSender) ? requestedSender : cfg.senderEmail;

      // Optionally save new custom recipients into emailContacts so the admin can reuse them later
      if (data.saveNewRecipients !== false) {
        for (const email of recipients) {
          await query(
            `INSERT INTO "emailContacts" (email, "groupLabel", "createdBy")
             VALUES ($1, $2, $3)
             ON CONFLICT (email) DO NOTHING`,
            [email, recipientGroup, user.id],
          );
        }
      }

      const delivery = await deliverViaSmtp(cfg, senderEmail, recipients, subject, body);

      const saved = await queryOne(
        `INSERT INTO "outboundEmails" ("senderEmail", "recipientEmails", subject, body, "recipientGroup", "deliveryStatus", "deliveryError", "sentByUserId")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          senderEmail,
          JSON.stringify(recipients),
          subject,
          body,
          recipientGroup,
          delivery.status,
          delivery.error,
          user.id,
        ],
      );

      await logAdminActivity(user.id, "sent_platform_email", "outbound_email", Number(saved!.id), {
        senderEmail,
        recipientCount: recipients.length,
        deliveryStatus: delivery.status,
      });

      res.json({
        ...saved,
        deliveryStatus: delivery.status,
        deliveryError: delivery.error,
        message:
          delivery.status === "sent"
            ? `Email sent via ${senderEmail} to ${recipients.length} recipient(s).`
            : delivery.error || "Saved to Communication Log.",
      });
    }),
  );

  router.post(
    "/email/outbound/:id/retry",
    adminOnly,
    asyncHandler(async (req, res) => {
      const user = await requireAdmin(req);
      const id = Number(req.params.id);
      const row = await queryOne<{
        id: number;
        senderEmail: string;
        recipientEmails: string;
        subject: string;
        body: string;
      }>(`SELECT id, "senderEmail", "recipientEmails", subject, body FROM "outboundEmails" WHERE id = $1 LIMIT 1`, [id]);
      if (!row) throw new ApiError(404, "Email record not found.");

      let recipients: string[] = [];
      try {
        const parsed = JSON.parse(row.recipientEmails);
        if (Array.isArray(parsed)) recipients = parsed.map(String).filter(isValidEmail);
      } catch {
        recipients = row.recipientEmails.split(/[,;\s]+/).filter(isValidEmail);
      }

      const cfg = await getEmailConfig();
      const delivery = await deliverViaSmtp(cfg, row.senderEmail || cfg.senderEmail, recipients, row.subject, row.body);

      const updated = await queryOne(
        `UPDATE "outboundEmails" SET "deliveryStatus" = $1, "deliveryError" = $2 WHERE id = $3 RETURNING *`,
        [delivery.status, delivery.error, id],
      );
      await logAdminActivity(user.id, "retried_platform_email", "outbound_email", id, {
        deliveryStatus: delivery.status,
      });
      res.json({
        ...updated,
        message: delivery.status === "sent" ? "Email delivered successfully." : delivery.error || "Retry failed.",
      });
    }),
  );

  return router;
}
