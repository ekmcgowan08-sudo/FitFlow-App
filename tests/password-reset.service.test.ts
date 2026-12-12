// tests/password-reset.service.test.ts
// Unit tests for auth/password-reset.service.ts: token issuance and
// single-use consumption.

import { prismaMock } from "../__mocks__/@prisma/client";
import { createPasswordResetToken, consumePasswordResetToken } from "../src/auth/password-reset.service";
import { UnauthorizedError } from "../src/lib/errors";

const userId = "11111111-1111-1111-1111-111111111111";

describe("password-reset.service", () => {
  describe("createPasswordResetToken", () => {
    it("stores only the token's hash, never the plaintext token it returns", async () => {
      prismaMock.passwordResetToken.create.mockResolvedValueOnce({ id: "prt-1" });

      const tokenPlain = await createPasswordResetToken(userId);

      expect(tokenPlain).toBeTruthy();
      const createArgs = prismaMock.passwordResetToken.create.mock.calls[0][0];
      expect(createArgs.data.userId).toBe(userId);
      expect(createArgs.data.tokenHash).not.toBe(tokenPlain);
      expect(createArgs.data.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });
  });

  describe("consumePasswordResetToken", () => {
    it("marks the token used and returns its userId when the token is valid", async () => {
      prismaMock.passwordResetToken.updateMany.mockResolvedValueOnce({ count: 1 });
      prismaMock.passwordResetToken.findUnique.mockResolvedValueOnce({ id: "prt-1", userId });

      const result = await consumePasswordResetToken("a-plaintext-token");

      expect(result).toBe(userId);
      // The WHERE clause is the actual single-use/expiry guard - any
      // token already used, or past its own expiresAt, matches zero
      // rows and updateMany reports count: 0 (covered below), rather
      // than this function re-checking those fields itself after the
      // fact.
      const updateArgs = prismaMock.passwordResetToken.updateMany.mock.calls[0][0];
      expect(updateArgs.where.usedAt).toBeNull();
      expect(updateArgs.where.expiresAt.gt).toBeInstanceOf(Date);
      expect(updateArgs.data.usedAt).toBeInstanceOf(Date);
    });

    it("rejects with UnauthorizedError when no row matches (unknown, expired, or already-used token)", async () => {
      prismaMock.passwordResetToken.updateMany.mockResolvedValueOnce({ count: 0 });

      await expect(consumePasswordResetToken("no-such-token")).rejects.toBeInstanceOf(UnauthorizedError);
      expect(prismaMock.passwordResetToken.findUnique).not.toHaveBeenCalled();
    });
  });
});
