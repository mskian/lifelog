import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  KeyRound,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { BrandMark } from "../components/Brand";
import { ThemeSwitcher } from "../components/ThemeSwitcher";
import { notify } from "../components/Toast";
import { api } from "../lib/api";
import { num } from "../lib/format";
import { APP_VERSION } from "../lib/journal";
import { PublicEntryPage } from "./PublicEntryPage";
import { Workspace } from "./Workspace";

type AuthField = "name" | "setup" | "email" | "password";
type FieldErrors = Partial<Record<AuthField, string>>;

function evaluatePasswordStrength(password: string): {
  score: number;
  label: string;
} {
  if (!password) return { score: 0, label: "Use 12–100 characters" };
  if (password.length < 12) {
    return {
      score: 1,
      label: num(12 - password.length) + " more characters needed",
    };
  }
  let score = 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^a-zA-Z0-9]/.test(password) || password.length >= 16) score++;
  const labels = ["Too short", "Fair", "Good", "Strong", "Very strong"];
  return { score, label: labels[score] };
}

export function App() {
  const isPublic = location.pathname.startsWith("/p/");
  const me = useQuery({
    queryKey: ["me"],
    queryFn: () => api<{ name: string; csrf: string; setup: boolean }>("me"),
    enabled: !isPublic,
  });

  const [nameInput, setNameInput] = useState("");
  const [setupInput, setSetupInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showSetupKey, setShowSetupKey] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (me.error) notify(me.error.message);
  }, [me.error]);

  if (isPublic) return <PublicEntryPage />;

  if (!me.data) {
    return (
      <main className="splash-shell">
        <div className="surface-card splash-card">
          <BrandMark />
          {me.error ? (
            <>
              <p className="muted-copy">
                Could not connect to your LifeLog server.
              </p>
              <button
                type="button"
                className="btn-primary"
                onClick={() => void me.refetch()}
              >
                <RefreshCw />
                <span>Retry connection</span>
              </button>
            </>
          ) : (
            <>
              <p className="muted-copy">Opening your private journal…</p>
              <div className="skeleton-line skeleton-sm" />
            </>
          )}
        </div>
      </main>
    );
  }

  if (me.data.csrf) {
    return <Workspace csrf={me.data.csrf} name={me.data.name} />;
  }

  const setup = me.data.setup;
  const strength = evaluatePasswordStrength(passwordInput);

  function clearFieldError(field: AuthField) {
    setFormError("");
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
  }

  function handlePasswordKeyState(event: KeyboardEvent<HTMLInputElement>) {
    if (typeof event.getModifierState === "function") {
      setCapsLockOn(event.getModifierState("CapsLock"));
    }
  }

  function focusField(field: AuthField) {
    formRef.current
      ?.querySelector<HTMLInputElement>('[name="' + field + '"]')
      ?.focus();
  }

  return (
    <div className="auth-shell">
      <div className="auth-header-wrap">
        <header className="auth-header">
          <div className="auth-brand-group">
            <BrandMark />
            <span className="version-tag">v{APP_VERSION}</span>
          </div>
          <ThemeSwitcher variant="menu" />
        </header>
      </div>

      <main className="auth-main">
        <div className="auth-stack">
          <form
            ref={formRef}
            noValidate
            method="post"
            className="surface-card auth-card"
            onSubmit={async (event) => {
              event.preventDefault();
              if (busy) return;

              if (!navigator.onLine) {
                const msg = "You appear to be offline. Reconnect and try again.";
                setFormError(msg);
                notify(msg, "warning");
                return;
              }

              const trimmedName = nameInput.trim();
              const trimmedSetup = setupInput.trim();
              const trimmedEmail = emailInput.trim();
              const errors: FieldErrors = {};

              if (setup) {
                if (!trimmedName || /[\x00-\x1f]/.test(trimmedName) || trimmedName.length > 60) {
                  errors.name = "Enter your display name (up to 60 characters).";
                }
                if (trimmedSetup.length < 24 || trimmedSetup.length > 256) {
                  errors.setup = "Enter the full SETUP_KEY from your .env file.";
                }
              }

              if (
                !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) ||
                trimmedEmail.length > 254
              ) {
                errors.email = "Enter a valid email address.";
              }

              if (
                !passwordInput.trim() ||
                passwordInput.length < 12 ||
                passwordInput.length > 100
              ) {
                errors.password = "Use between 12 and 100 characters.";
              }

              const firstInvalid = (
                ["name", "setup", "email", "password"] as AuthField[]
              ).find((key) => errors[key]);

              if (firstInvalid) {
                setFieldErrors(errors);
                setFormError("");
                focusField(firstInvalid);
                notify(errors[firstInvalid]!, "warning");
                return;
              }

              setFieldErrors({});
              setFormError("");
              setShowPassword(false);
              setShowSetupKey(false);
              setCapsLockOn(false);
              setBusy(true);

              const payload = setup
                ? {
                    name: trimmedName,
                    setup: trimmedSetup,
                    email: trimmedEmail,
                    password: passwordInput,
                  }
                : {
                    email: trimmedEmail,
                    password: passwordInput,
                  };

              try {
                const { token } = await api<{ token: string }>(
                  "login-challenge",
                );
                await api(
                  "auth/" + (setup ? "sign-up" : "sign-in") + "/email",
                  payload,
                  token,
                );
                const signed = await me.refetch();
                if (signed.data?.csrf) {
                  setPasswordInput("");
                  setSetupInput("");
                  notify(setup ? "Account created." : "Signed in.", "success");
                } else {
                  const msg =
                    "Session could not be started. Check browser cookie settings.";
                  setFormError(msg);
                  notify(msg);
                }
              } catch (error) {
                const msg = (error as Error).message;
                setFormError(msg);
                notify(msg);
                setPasswordInput("");
                requestAnimationFrame(() => focusField("password"));
              } finally {
                setBusy(false);
              }
            }}
          >
            <div className="auth-intro">
              <div className="auth-intro-top">
                <span className="auth-shield" aria-hidden="true">
                  {setup ? <KeyRound /> : <ShieldCheck />}
                </span>
                <span className="auth-mode-pill">
                  {setup ? "First-time setup" : "Owner sign in"}
                </span>
              </div>
              <h1>{setup ? "Create your journal" : "Welcome back"}</h1>
              <p className="muted-copy">
                {setup
                  ? "Set up your single owner account to start writing privately."
                  : "Sign in to open your private personal journal."}
              </p>
            </div>

            {formError && (
              <div className="auth-alert" role="alert">
                <AlertCircle />
                <span>{formError}</span>
              </div>
            )}

            <div className="auth-fields">
              {setup && (
                <>
                  <label className="field-group">
                    <span>Name</span>
                    <input
                      required
                      name="name"
                      maxLength={60}
                      autoComplete="name"
                      placeholder="Your display name"
                      value={nameInput}
                      aria-invalid={Boolean(fieldErrors.name)}
                      aria-describedby={
                        fieldErrors.name ? "err-name" : undefined
                      }
                      onChange={(event) => {
                        setNameInput(event.target.value);
                        clearFieldError("name");
                      }}
                    />
                    {fieldErrors.name && (
                      <span id="err-name" className="field-error" role="alert">
                        {fieldErrors.name}
                      </span>
                    )}
                  </label>

                  <label className="field-group">
                    <span>Setup key</span>
                    <div className="password-wrap">
                      <input
                        required
                        maxLength={256}
                        name="setup"
                        type={showSetupKey ? "text" : "password"}
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Paste SETUP_KEY from .env"
                        value={setupInput}
                        aria-invalid={Boolean(fieldErrors.setup)}
                        aria-describedby={
                          fieldErrors.setup ? "err-setup" : undefined
                        }
                        onChange={(event) => {
                          setSetupInput(event.target.value);
                          clearFieldError("setup");
                        }}
                      />
                      <button
                        type="button"
                        className="password-toggle"
                        aria-label={
                          showSetupKey ? "Hide setup key" : "Show setup key"
                        }
                        onClick={() => setShowSetupKey((prev) => !prev)}
                      >
                        {showSetupKey ? <EyeOff /> : <Eye />}
                      </button>
                    </div>
                    {fieldErrors.setup && (
                      <span id="err-setup" className="field-error" role="alert">
                        {fieldErrors.setup}
                      </span>
                    )}
                  </label>
                </>
              )}

              <label className="field-group">
                <span>Email</span>
                <input
                  required
                  type="email"
                  maxLength={254}
                  spellCheck={false}
                  autoCapitalize="none"
                  placeholder="you@example.com"
                  name="email"
                  autoComplete="username"
                  value={emailInput}
                  aria-invalid={Boolean(fieldErrors.email)}
                  aria-describedby={fieldErrors.email ? "err-email" : undefined}
                  onChange={(event) => {
                    setEmailInput(event.target.value);
                    clearFieldError("email");
                  }}
                />
                {fieldErrors.email && (
                  <span id="err-email" className="field-error" role="alert">
                    {fieldErrors.email}
                  </span>
                )}
              </label>

              <label className="field-group">
                <span className="field-label-row">
                  <span>Password</span>
                  {setup && (
                    <span className="char-meter">
                      {num(passwordInput.length)} / {num(100)}
                    </span>
                  )}
                </span>
                <div className="password-wrap">
                  <input
                    required
                    spellCheck={false}
                    autoCapitalize="none"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    minLength={12}
                    maxLength={100}
                    autoComplete={setup ? "new-password" : "current-password"}
                    placeholder="12–100 characters"
                    value={passwordInput}
                    aria-invalid={Boolean(fieldErrors.password)}
                    aria-describedby={
                      fieldErrors.password ? "err-password" : undefined
                    }
                    onKeyUp={handlePasswordKeyState}
                    onKeyDown={handlePasswordKeyState}
                    onChange={(event) => {
                      setPasswordInput(event.target.value);
                      clearFieldError("password");
                    }}
                  />
                  <button
                    type="button"
                    className="password-toggle"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                    onClick={() => setShowPassword((prev) => !prev)}
                  >
                    {showPassword ? <EyeOff /> : <Eye />}
                  </button>
                </div>

                {capsLockOn && (
                  <span className="caps-notice" role="status">
                    Caps Lock is on
                  </span>
                )}

                {setup && (
                  <div className="strength-wrap" aria-live="polite">
                    <div className="strength-bars" aria-hidden="true">
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={
                            "strength-seg" +
                            (strength.score >= step
                              ? " strength-" + strength.score
                              : "")
                          }
                        />
                      ))}
                    </div>
                    <span className="strength-label">{strength.label}</span>
                  </div>
                )}

                {fieldErrors.password && (
                  <span id="err-password" className="field-error" role="alert">
                    {fieldErrors.password}
                  </span>
                )}
              </label>
            </div>

            <button
              type="submit"
              className="btn-primary auth-submit"
              disabled={busy}
            >
              <span>
                {busy
                  ? setup
                    ? "Creating account…"
                    : "Signing in…"
                  : setup
                    ? "Create owner account"
                    : "Sign in"}
              </span>
              <ArrowRight />
            </button>
          </form>

          <p className="auth-footnote">
            <LockKeyhole />
            <span>
              Private single-owner journal · Auto-locks after 30 min idle
            </span>
          </p>
        </div>
      </main>
    </div>
  );
}
