// Optional SMTP transport for transactional email (currently: password-
// reset links — see auth.routes.ts's /auth/request-password-reset).
// Entirely opt-in, same pattern as lib/redis-client.ts: with SMTP_HOST
// unset (the default — see .env.example), there is no transport and
// sendPasswordResetEmail() falls back to logging the reset link to the
// server console instead of actually emailing it. That's deliberate,
// not a missing feature — it keeps password reset fully working (and
// testable end to end) in local dev and CI, where nobody has a real
// mailbox to check, without silently no-op'ing: whoever is running the
// server can always find the link in its own logs. Set
// SMTP_HOST/PORT/USER/PASS/FROM to start actually sending mail; no code
// change required either way.
import nodemailer, { Transporter } from "nodemailer";

const transporter: Transporter | undefined = process.env.SMTP_HOST
  ? nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      // Port 465 is implicit TLS from the first byte; anything else
      // (587, 25) starts plaintext and upgrades via STARTTLS, which
      // nodemailer negotiates on its own when `secure` is false — it's
      // not "no encryption", it's "a different handshake".
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    })
  : undefined;

const FROM_ADDRESS = process.env.SMTP_FROM ?? "no-reply@fitflow.example";

transporter?.verify((err) => {
  if (err) {
    // Fails loudly but doesn't crash the process: a password-reset
    // request landing a few minutes before SMTP config is fixed
    // shouldn't take the whole API down with it.
    console.error("[email] SMTP transport verification failed:", err.message);
  }
});

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  if (!transporter) {
    console.log(`[email] SMTP not configured - password reset link for ${to}: ${resetUrl}`);
    return;
  }

  await transporter.sendMail({
    from: FROM_ADDRESS,
    to,
    subject: "Reset your FitFlow password",
    text: `We received a request to reset your FitFlow password. Use the link below within the next hour:\n\n${resetUrl}\n\nIf you didn't request this, you can safely ignore this email - your password hasn't been changed.`,
    html: `<p>We received a request to reset your FitFlow password. Use the link below within the next hour:</p><p><a href="${resetUrl}">${resetUrl}</a></p><p>If you didn't request this, you can safely ignore this email — your password hasn't been changed.</p>`,
  });
}
