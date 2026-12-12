import { FormEvent, useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPasswordReset } from '../api/endpoints';
import { ApiError } from '../api/client';
import { Button, ErrorBanner, Field, Input, Label } from '../components/ui';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Separate from `error` - once this is true, the form itself is
  // replaced by the confirmation message below (see the render below),
  // same shape as a normal success state anywhere else in this app.
  const [submitted, setSubmitted] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      await requestPasswordReset(email);
      // The API returns this same 204 whether or not the email has an
      // account (see auth.routes.ts) - deliberately, to avoid letting
      // this form be used to probe which emails are registered. The UI
      // follows that lead: there is no "no account with that email"
      // state to show here, on purpose.
      setSubmitted(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to send a reset link. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center">
          <div className="mb-3 h-10 w-10 rounded-lg bg-brand-500" />
          <h1 className="text-xl font-semibold text-slate-900">Reset your password</h1>
          <p className="text-sm text-slate-500">We'll email you a link to choose a new one</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          {submitted ? (
            <div className="text-sm text-slate-700">
              <p>
                If an account exists for <span className="font-medium">{email}</span>, we've sent a link to reset
                its password. The link expires in an hour.
              </p>
              <Link to="/login" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700">
                Back to sign in
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <ErrorBanner message={error} />
              <Field>
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </Field>
              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Sending…' : 'Send reset link'}
              </Button>
              <Link
                to="/login"
                className="mt-4 block text-center text-sm font-medium text-brand-600 hover:text-brand-700"
              >
                Back to sign in
              </Link>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
