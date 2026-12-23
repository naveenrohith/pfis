import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Inbox,
  LoaderCircle,
  LockKeyhole,
  ShieldCheck,
  WalletCards,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input, Label } from '@/components/ui/Input';
import { ThemeToggle } from '@/app/ThemeToggle';
import { useAuth } from './AuthContext';

type View = 'login' | 'register';

const AUTH_ERROR_MESSAGES: Record<string, string> = {
  google_not_configured: 'Google sign-in is not available in this environment yet.',
  google_start_failed: 'Google sign-in could not start. Try again or use email and password.',
  google_signin_failed: 'Google could not complete sign-in. Try again or use email and password.',
  google_identity_invalid:
    'Google could not verify this sign-in. Start again and choose your PFIS account.',
  google_account_not_allowed:
    'This Google account is not enabled for this PFIS deployment. Contact the workspace administrator if this is unexpected.',
  account_link_required: 'This email already has a PFIS account. Sign in with your password first.',
};

function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" focusable="false">
      <path
        fill="#4285F4"
        d="M21.6 12.23c0-.71-.06-1.4-.18-2.07H12v3.92h5.38a4.6 4.6 0 0 1-2 3.02v2.54h3.24c1.9-1.75 2.98-4.33 2.98-7.41Z"
      />
      <path
        fill="#34A853"
        d="M12 22c2.7 0 4.98-.9 6.63-2.36l-3.24-2.54c-.9.6-2.05.96-3.39.96-2.61 0-4.82-1.76-5.61-4.13H3.04v2.62A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.39 13.93A6.02 6.02 0 0 1 6.08 12c0-.67.11-1.32.31-1.93V7.45H3.04A10 10 0 0 0 2 12c0 1.63.39 3.17 1.04 4.55l3.35-2.62Z"
      />
      <path
        fill="#EA4335"
        d="M12 5.94c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.63 9.63 0 0 0 12 2a10 10 0 0 0-8.96 5.45l3.35 2.62C7.18 7.7 9.39 5.94 12 5.94Z"
      />
    </svg>
  );
}

export function AuthScreen() {
  const { login, register, startDemo, expiryMessage, clearExpiryMessage } = useAuth();
  const [view, setView] = useState<View>('login');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const errorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('auth_error');
    if (code) {
      setError(AUTH_ERROR_MESSAGES[code] ?? 'Sign-in could not be completed. Try again.');
      params.delete('auth_error');
      const query = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${query ? `?${query}` : ''}`);
    }
  }, []);

  function changeView(next: View) {
    setView(next);
    setError(null);
    clearExpiryMessage();
    setPassword('');
    setShowPassword(false);
  }

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    clearExpiryMessage();
    try {
      await action();
    } catch (caught) {
      setError((caught as Error).message || 'PFIS could not complete that request. Try again.');
      window.requestAnimationFrame(() => errorRef.current?.focus());
    } finally {
      setBusy(false);
    }
  }

  const message = error ?? expiryMessage;

  return (
    <main className="min-h-dvh overflow-x-hidden bg-background">
      <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 pt-4 sm:px-6 sm:pt-6">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-border bg-card text-primary">
            <WalletCards aria-hidden="true" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-semibold" translate="no">
              PFIS
            </p>
            <p className="text-sm text-muted-foreground">Private financial workspace</p>
          </div>
        </div>
        <ThemeToggle />
      </div>

      <div className="mx-auto grid w-full max-w-5xl gap-10 px-4 py-8 sm:px-6 sm:py-12 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:items-center lg:gap-16">
        <section
          aria-labelledby="auth-title"
          className="w-full max-w-md justify-self-center sm:rounded-xl sm:border sm:border-border sm:bg-card sm:p-8 lg:col-start-2 lg:row-start-1 lg:max-w-none"
        >
          {view === 'register' ? (
            <button
              type="button"
              onClick={() => changeView('login')}
              className="focus-ring -ml-1 mb-4 inline-flex min-h-11 items-center gap-2 rounded-lg px-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to sign in
            </button>
          ) : null}

          <h1
            id="auth-title"
            className="text-balance text-2xl font-semibold tracking-tight sm:text-[1.75rem]"
          >
            {view === 'login' ? 'Open your financial workspace' : 'Create your private workspace'}
          </h1>
          <p className="mt-2 text-pretty text-sm text-muted-foreground">
            {view === 'login'
              ? 'Your session stays in a protected browser cookie and can be revoked from the server.'
              : 'Start with your identity. Inbox access remains a separate decision after sign-up.'}
          </p>

          {message ? (
            <div
              ref={errorRef}
              tabIndex={-1}
              role="alert"
              aria-live="assertive"
              className="focus-ring mt-5 flex items-start gap-3 rounded-lg border border-l-2 border-border border-l-danger bg-card p-3 text-sm text-foreground"
            >
              <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-danger" />
              <span>{message}</span>
            </div>
          ) : null}

          <div className="mt-6 grid gap-4">
            <a
              href="/api/auth/google/login"
              className="focus-ring inline-flex h-12 w-full items-center justify-center gap-3 rounded-lg border border-[#747775] bg-white px-4 font-sans text-sm font-medium text-[#1f1f1f] transition-[background-color,box-shadow] hover:bg-[#f8fafd] active:bg-[#f1f3f4]"
            >
              <GoogleMark /> Continue with Google
            </a>
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
              <span>or use email</span>
              <span aria-hidden="true" className="h-px flex-1 bg-border" />
            </div>
          </div>

          <form
            className="mt-4 grid gap-4"
            aria-busy={busy}
            onSubmit={(event) => {
              event.preventDefault();
              if (view === 'login') void run(() => login(email, password));
              else void run(() => register(name, email, password, 'INR'));
            }}
          >
            {view === 'register' ? (
              <div className="grid gap-1.5">
                <Label htmlFor="name">Name</Label>
                <Input
                  id="name"
                  name="name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  maxLength={255}
                  autoComplete="name"
                />
              </div>
            ) : null}

            <div className="grid gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="username"
                inputMode="email"
                spellCheck={false}
              />
            </div>

            <div className="grid gap-1.5">
              <div className="flex items-center justify-between gap-3">
                <Label htmlFor="password">Password</Label>
                {view === 'register' ? (
                  <span id="password-hint" className="text-sm text-muted-foreground">
                    12 characters minimum
                  </span>
                ) : null}
              </div>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  className="pr-12"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={view === 'register' ? 12 : 8}
                  autoComplete={view === 'login' ? 'current-password' : 'new-password'}
                  aria-describedby={view === 'register' ? 'password-hint' : undefined}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="focus-ring absolute right-0.5 top-0.5 grid h-10 w-10 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="h-4 w-4" />
                  ) : (
                    <Eye aria-hidden="true" className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <Button type="submit" disabled={busy} className="mt-1 w-full" size="lg">
              {busy ? (
                <LoaderCircle
                  aria-hidden="true"
                  className="h-4 w-4 animate-spin motion-reduce:animate-none"
                />
              ) : (
                <LockKeyhole aria-hidden="true" className="h-4 w-4" />
              )}
              {busy
                ? view === 'login'
                  ? 'Signing in…'
                  : 'Creating workspace…'
                : view === 'login'
                  ? 'Sign in securely'
                  : 'Create workspace'}
            </Button>
          </form>

          <div className="mt-6 grid gap-2 border-t border-border pt-5 text-center">
            {view === 'login' ? (
              <>
                <p className="text-sm text-muted-foreground">
                  New to PFIS?{' '}
                  <button
                    type="button"
                    onClick={() => changeView('register')}
                    className="focus-ring min-h-11 rounded-lg px-1 font-medium text-foreground transition-colors hover:text-primary"
                  >
                    Create a private workspace
                  </button>
                </p>
                <Button
                  variant="ghost"
                  className="min-h-11 w-full text-muted-foreground"
                  type="button"
                  disabled={busy}
                  onClick={() => void run(startDemo)}
                >
                  Preview with synthetic data
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Creating an account does not connect Gmail or grant inbox access.
              </p>
            )}
          </div>
        </section>

        <section
          aria-labelledby="auth-access-title"
          className="w-full max-w-md justify-self-center lg:col-start-1 lg:row-start-1 lg:max-w-lg lg:justify-self-start"
        >
          <h2
            id="auth-access-title"
            className="text-balance text-xl font-semibold tracking-tight lg:text-3xl"
          >
            Identity now. Inbox access later.
          </h2>
          <p className="mt-3 text-pretty text-sm text-muted-foreground lg:text-base">
            PFIS reconciles your accounts, cards and statements into one private ledger. Sign in
            first, and connect an inbox only when you choose to bring in transaction evidence.
          </p>

          <ol
            aria-label="What PFIS can access"
            className="mt-6 divide-y divide-border rounded-xl border border-border bg-card"
          >
            <li className="flex items-start gap-3 p-4">
              <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Sign in</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Identity only: your name and verified email.
                </p>
              </div>
              <span className="shrink-0 text-sm font-medium text-primary">Now</span>
            </li>
            <li className="flex items-start gap-3 p-4">
              <Inbox aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">Connect inbox</p>
                <p className="mt-0.5 text-sm text-muted-foreground">
                  Read-only Gmail access, requested separately inside your workspace.
                </p>
              </div>
              <span className="shrink-0 text-sm text-muted-foreground">Later</span>
            </li>
          </ol>
        </section>
      </div>
    </main>
  );
}
