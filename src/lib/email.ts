import "server-only";

/**
 * Server entry point for transactional email.
 * - Transport + provider selection: `./email/provider` (Resend → SMTP → log-only).
 * - Branded bilingual templates: `./email/templates`.
 * `sendEmail()` never throws; callers treat mail as best-effort.
 */
export {
  sendEmail,
  escapeHtml,
  isEmailConfigured,
  emailProviderStatus,
  resolveProvider,
  normalizeRecipients,
  type EmailProvider,
  type SendEmailInput,
  type SendEmailResult,
} from "./email/provider";
export { verifyEmail, resetPassword, welcome, contactNotification, type RenderedEmail } from "./email/templates";
