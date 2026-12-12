import { test, expect } from '@playwright/test';
import { registerTestUser, API_BASE_URL } from './support';

// Covers the full forgot-password -> reset-password -> sign in with
// the new password flow through the real UI. Retrieving a real, usable
// token without a real mailbox to check relies on
// ENABLE_TEST_ONLY_ENDPOINTS (see its own comment in src/lib/env.ts for
// why that's the only way to do this at all - the plaintext token is
// never persisted anywhere, even server-side, once it's handed off) -
// set in CI (.github/workflows/ci.yml) and expected to be set for a
// local run of this spec too; see e2e/README.md.
test('forgot password -> reset password -> can sign in with the new password', async ({ page, request }) => {
  const user = await registerTestUser(request, 'e2e-pwreset');

  await page.goto('/login');
  await page.getByRole('link', { name: 'Forgot your password?' }).click();
  await expect(page).toHaveURL(/\/forgot-password$/);

  await page.locator('#email').fill(user.email);
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/auth/request-password-reset')),
    page.getByRole('button', { name: 'Send reset link' }).click(),
  ]);
  await expect(page.getByText(/we've sent a link/i)).toBeVisible();

  const { testOnlyToken } = await response.json();
  expect(testOnlyToken).toBeTruthy();

  await page.goto(`/reset-password?token=${encodeURIComponent(testOnlyToken)}`);
  await page.locator('#newPassword').fill('brand-new-e2e-password-123');
  await page.locator('#confirmPassword').fill('brand-new-e2e-password-123');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await page.waitForURL('/login');

  // The old password no longer works - every session this flow
  // revokes server-side is a logout for the account, and the account
  // itself should reject its own former password.
  const oldPasswordLogin = await request.post(`${API_BASE_URL}/v1/auth/login`, {
    data: { email: user.email, password: 'demo-password-123' },
  });
  expect(oldPasswordLogin.status()).toBe(401);

  await page.locator('#email').fill(user.email);
  await page.locator('#password').fill('brand-new-e2e-password-123');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL('/');
});

test('a reset token can only be used once', async ({ page, request }) => {
  const user = await registerTestUser(request, 'e2e-pwreset-reuse');

  const res = await request.post(`${API_BASE_URL}/v1/auth/request-password-reset`, {
    data: { email: user.email },
  });
  const { testOnlyToken } = await res.json();

  await page.goto(`/reset-password?token=${encodeURIComponent(testOnlyToken)}`);
  await page.locator('#newPassword').fill('first-new-password-123');
  await page.locator('#confirmPassword').fill('first-new-password-123');
  await page.getByRole('button', { name: 'Reset password' }).click();
  await page.waitForURL('/login');

  await page.goto(`/reset-password?token=${encodeURIComponent(testOnlyToken)}`);
  await page.locator('#newPassword').fill('second-new-password-456');
  await page.locator('#confirmPassword').fill('second-new-password-456');
  await page.getByRole('button', { name: 'Reset password' }).click();

  await expect(page.getByText(/invalid or has expired/i)).toBeVisible();
});
