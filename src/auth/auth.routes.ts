// Registration, login, refresh, and logout, wired to the refresh-token
// rotation service (auth/token.service.ts) and rate limiters
// (rbac/rate-limit.middleware.ts).

import { Router, Request, Response, NextFunction } from "express";
import { RoleCode } from "@prisma/client";
import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma-client";
import { ValidationError, UnauthorizedError, ConflictError } from "../lib/errors";
import { issueTokenPair, rotateRefreshToken, revokeRefreshToken, revokeAllRefreshTokensForUser } from "./token.service";
import { createPasswordResetToken, consumePasswordResetToken } from "./password-reset.service";
import { sendPasswordResetEmail } from "../lib/email";
import { PASSWORD_RESET_URL_BASE, ENABLE_TEST_ONLY_ENDPOINTS } from "../lib/env";
import {
  loginRateLimiter,
  refreshRateLimiter,
  registerRateLimiter,
  passwordResetRateLimiter,
} from "../rbac/rate-limit.middleware";

const router = Router();

const BCRYPT_COST_FACTOR = 12;
const MIN_PASSWORD_LENGTH = 8;

// Precomputed once at module load, never tied to any real account: used
// as the bcrypt.compare target when login can't find a matching active
// account, so the request takes the same time either way. Without this,
// bcrypt.compare (cost factor 12, tens of milliseconds) only ever runs
// for a real, active account — response latency alone would let an
// attacker enumerate which emails have accounts, even though the 401
// body is already identical for both cases.
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("not-a-real-password-used-only-for-timing", BCRYPT_COST_FACTOR);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function tokenPairResponseBody(tokens: {
  accessToken: string;
  refreshToken: string;
  tokenType: "Bearer";
  accessTokenExpiresIn: number;
  refreshTokenExpiresAt: Date;
}) {
  return {
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
    tokenType: tokens.tokenType,
    accessTokenExpiresIn: tokens.accessTokenExpiresIn,
    refreshTokenExpiresAt: tokens.refreshTokenExpiresAt.toISOString(),
  };
}

// POST /v1/auth/register
router.post(
  "/auth/register",
  registerRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body as { email?: unknown; password?: unknown };

      if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
        throw new ValidationError("email and password are required");
      }
      if (password.length < MIN_PASSWORD_LENGTH) {
        throw new ValidationError(`password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      }

      const normalizedEmail = email.trim().toLowerCase();
      const existing = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true },
      });
      if (existing) {
        throw new ConflictError("An account with this email already exists");
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_COST_FACTOR);

      // Default role is looked up/created by code, never taken from the
      // request body — a client can't self-assign ADMIN or COACH at
      // registration time.
      const defaultRole = await prisma.role.upsert({
        where: { code: RoleCode.USER },
        update: {},
        create: { code: RoleCode.USER },
      });

      const user = await prisma.user.create({
        data: {
          email: normalizedEmail,
          passwordHash,
          roles: { create: [{ roleId: defaultRole.id }] },
        },
        select: { id: true, email: true },
      });

      const tokens = await issueTokenPair(user.id, user.email);
      return res.status(201).json({ user, ...tokenPairResponseBody(tokens) });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /v1/auth/login
router.post(
  "/auth/login",
  loginRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body as { email?: unknown; password?: unknown };
      if (!isNonEmptyString(email) || !isNonEmptyString(password)) {
        throw new ValidationError("email and password are required");
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, email: true, passwordHash: true, status: true },
      });

      // "No such user" and "wrong password" return the exact same 401,
      // message, AND timing — never reveal which part of the credential
      // pair was wrong, including via response latency. bcrypt.compare
      // always runs, against the real hash or the dummy one, before any
      // pass/fail decision, so a nonexistent or inactive account takes
      // the same time to reject as a wrong password on a real one.
      const genericFailure = () => new UnauthorizedError("Invalid email or password");
      const passwordMatches = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_PASSWORD_HASH);

      if (!user || user.status !== "active" || !passwordMatches) {
        throw genericFailure();
      }

      const tokens = await issueTokenPair(user.id, user.email);
      return res.status(200).json({
        user: { id: user.id, email: user.email },
        ...tokenPairResponseBody(tokens),
      });
    } catch (err) {
      return next(err);
    }
  }
);

// POST /v1/auth/refresh
router.post(
  "/auth/refresh",
  refreshRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body as { refreshToken?: unknown };
      if (!isNonEmptyString(refreshToken)) {
        throw new ValidationError("refreshToken is required");
      }

      // rotateRefreshToken revokes the presented token and issues a new
      // pair atomically, and throws UnauthorizedError on reuse/expiry —
      // see auth/token.service.ts for the full rotation + reuse-detection
      // logic.
      const tokens = await rotateRefreshToken(refreshToken);
      return res.status(200).json(tokenPairResponseBody(tokens));
    } catch (err) {
      return next(err);
    }
  }
);

// POST /v1/auth/request-password-reset
router.post(
  "/auth/request-password-reset",
  passwordResetRateLimiter,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email } = req.body as { email?: unknown };
      if (!isNonEmptyString(email)) {
        throw new ValidationError("email is required");
      }

      const normalizedEmail = email.trim().toLowerCase();
      const user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
        select: { id: true, email: true, status: true },
      });

      // Always the same response, whether or not this email has an
      // account, and whether or not that account is active - the exact
      // same enumeration-prevention reasoning as login's generic 401
      // (see above). Unlike login, there's no password compare here to
      // keep timing constant, but the DB lookup itself is the dominant
      // cost either way, and it always runs.
      let testOnlyToken: string | undefined;
      if (user && user.status === "active") {
        const token = await createPasswordResetToken(user.id);
        const resetUrl = `${PASSWORD_RESET_URL_BASE}?token=${encodeURIComponent(token)}`;
        // Best-effort: a slow or failing mail provider shouldn't turn
        // into a 500 for the caller, who - by design - gets the same
        // response either way and has no way to tell the difference
        // anyway. The failure is still worth knowing about server-side.
        await sendPasswordResetEmail(user.email, resetUrl).catch((err) => {
          console.error("[auth] failed to send password reset email:", (err as Error).message);
        });
        if (ENABLE_TEST_ONLY_ENDPOINTS) testOnlyToken = token;
      }

      if (ENABLE_TEST_ONLY_ENDPOINTS) {
        return res.status(200).json({ testOnlyToken: testOnlyToken ?? null });
      }
      return res.status(204).send();
    } catch (err) {
      return next(err);
    }
  }
);

// POST /v1/auth/reset-password
router.post("/auth/reset-password", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { token, newPassword } = req.body as { token?: unknown; newPassword?: unknown };
    if (!isNonEmptyString(token) || !isNonEmptyString(newPassword)) {
      throw new ValidationError("token and newPassword are required");
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      throw new ValidationError(`newPassword must be at least ${MIN_PASSWORD_LENGTH} characters`);
    }

    // Throws UnauthorizedError for any invalid/expired/already-used
    // token - see password-reset.service.ts for why that's
    // deliberately as generic as a failed login.
    const userId = await consumePasswordResetToken(token);

    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_COST_FACTOR);
    await prisma.user.update({ where: { id: userId }, data: { passwordHash } });

    // Every existing session - including one an attacker who had
    // compromised the old password might be holding - stops working the
    // moment the password changes, not just on its own next natural
    // expiry.
    await revokeAllRefreshTokensForUser(userId);

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// POST /v1/auth/logout
router.post("/auth/logout", async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken, allSessions } = req.body as {
      refreshToken?: unknown;
      allSessions?: unknown;
    };

    // Logout is intentionally lenient on input — a missing/invalid token
    // still returns 204, since the end state ("client holds no valid
    // session") is the same either way. See revokeRefreshToken's
    // idempotency note in auth/token.service.ts.
    if (isNonEmptyString(refreshToken)) {
      await revokeRefreshToken(refreshToken, allSessions === true);
    }

    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

export default router;
