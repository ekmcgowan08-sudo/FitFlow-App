// Password-reset token issuance/consumption - same security pattern as
// auth/token.service.ts's refresh tokens (opaque random token, only its
// HMAC stored, single-use), but much shorter-lived: see
// PASSWORD_RESET_TOKEN_TTL_MINUTES in lib/token.config.ts.
import { prisma } from "../lib/prisma-client";
import { generateOpaqueToken, hashOpaqueToken } from "./token.service";
import { PASSWORD_RESET_TOKEN_TTL_MINUTES } from "../lib/token.config";
import { UnauthorizedError } from "../lib/errors";

/**
 * createPasswordResetToken — mints a new opaque token for the given
 * user and stores its hash. Does not revoke any previously-issued,
 * still-valid token for the same user: a user who requests a reset
 * twice in a row (e.g. the first email was slow to arrive) shouldn't
 * have their first, still-good link silently invalidated by the
 * second request.
 */
export async function createPasswordResetToken(userId: string): Promise<string> {
  const tokenPlain = generateOpaqueToken();
  await prisma.passwordResetToken.create({
    data: {
      userId,
      tokenHash: hashOpaqueToken(tokenPlain),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TOKEN_TTL_MINUTES * 60 * 1000),
    },
  });
  return tokenPlain;
}

/**
 * consumePasswordResetToken — validates a presented token (exists,
 * unused, unexpired) and marks it used in the same call, so a token can
 * never be redeemed twice even if two requests race on it. Returns the
 * associated userId on success; throws UnauthorizedError on any
 * failure, deliberately as generic as a failed login - which part was
 * wrong (nonexistent, expired, already used) is never worth revealing
 * to whoever is holding the token.
 */
export async function consumePasswordResetToken(tokenPlain: string): Promise<string> {
  const tokenHash = hashOpaqueToken(tokenPlain);

  // A conditional update (WHERE usedAt IS NULL AND expiresAt > now()),
  // not a separate read-then-write - the same compare-and-swap reason
  // issueTokenPair's rotation uses `updateMany` instead of `update`
  // (see token.service.ts): two concurrent redemptions of the same
  // token must not both succeed.
  const { count } = await prisma.passwordResetToken.updateMany({
    where: { tokenHash, usedAt: null, expiresAt: { gt: new Date() } },
    data: { usedAt: new Date() },
  });

  if (count === 0) {
    throw new UnauthorizedError("This password reset link is invalid or has expired.");
  }

  const token = await prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  // Can't be null: the updateMany above just matched and updated this
  // exact row, moments earlier in the same request - it can't have
  // disappeared in between.
  return token!.userId;
}
