import { FormEvent, useState } from 'react';
import { Link, Navigate, useSearchParams } from 'react-router-dom';
import { resetPassword } from '../api/endpoints';
import { ApiError } from '../api/client';
import { Button, ErrorBanner, Field, Input, Label } from '../components/ui';

const MIN_PASSWORD_LENGTH = 8;

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // No token in the URL at all means this page was reached some other
  // way than clicking a real reset link - nothing useful to show.
  if (!token) {
    return <Navigate to="/forgot-password" replace />;
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      await resetPassword(token as string, newPassword);
      // A full reload, not a router navigate: guarantees any in-memory
      // auth state from a now-invalid old session (every one of this
      // user's refresh tokens was just revoked server-side - see
      // auth.routes.ts's /auth/reset-password) is discarded, the same
      // reasoning api/client.ts's own 401 fallback uses.
      window.location.href = '/login';
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Unable to reset your password. The link may have expired - request a new one.',
      );
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 h-10 w-10 rounded-lg bg-brand-500" />
          <h1 className="text-xl font-semibold text-slate-900">Choose a new password</h1>
        </div>
        <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <ErrorBanner message={error} />
          <Field>
            <Label htmlFor="newPassword">New password</Label>
            <Input
              id="newPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </Field>
          <Field>
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <Input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </Field>
          <Button type="submit" disabled={isSubmitting} className="w-full">
            {isSubmitting ? 'Resetting…' : 'Reset password'}
          </Button>
          <Link to="/login" className="mt-4 block text-center text-sm font-medium text-brand-600 hover:text-brand-700">
            Back to sign in
          </Link>
        </form>
      </div>
    </div>
  );
}
