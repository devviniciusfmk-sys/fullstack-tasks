import { LogIn, Play, UserPlus } from "lucide-react";
import { type FormEvent, useState } from "react";
import { login, register } from "../api";

interface AuthFormProps {
  onAuth: (email: string, token: string, displayName: string | null) => void;
  onDemo: () => void;
}

export function AuthForm({ onAuth, onDemo }: AuthFormProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const result =
        mode === "login"
          ? await login(email.trim(), password)
          : await register(email.trim(), password, displayName.trim() || undefined);
      onAuth(result.user.email, result.token, result.user.displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not log in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-form">
      <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="lead">
        {mode === "login"
          ? "Log in to see your tasks and what to do next."
          : "Your tasks stay private to your account."}
      </p>
      <button
        type="button"
        className="btn btn-secondary btn-lg btn-block"
        onClick={onDemo}
        disabled={busy}
      >
        <Play className="i i-sm ia-nudge" aria-hidden="true" />
        Try the demo — no account needed
      </button>
      <p className="divider">or with email</p>
      <form onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor="auth-email">Email</label>
          <input
            className="input"
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            autoComplete="email"
            required
          />
        </div>
        {mode === "register" ? (
          <div className="field">
            <label htmlFor="auth-display-name">Display name (optional)</label>
            <input
              className="input"
              id="auth-display-name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="Your name"
              autoComplete="name"
              maxLength={100}
            />
          </div>
        ) : null}
        <div className="field">
          <label htmlFor="auth-password">Password</label>
          <input
            className="input"
            id="auth-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "register" ? "At least 8 characters" : "Your password"}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
            minLength={8}
            required
          />
        </div>
        {error ? (
          <p role="alert" className="error">
            {error}
          </p>
        ) : null}
        <button
          type="submit"
          className="btn btn-primary btn-lg btn-block auth-submit"
          disabled={busy}
        >
          {mode === "login" ? (
            <LogIn className="i i-sm ia-nudge" aria-hidden="true" />
          ) : (
            <UserPlus className="i i-sm ia-pop" aria-hidden="true" />
          )}
          {/* Text that changes sits in its own span, so a page translator can't break it. */}
          <span>{mode === "login" ? "Log in" : "Create account"}</span>
        </button>
      </form>
      <p className="auth-foot">
        <span>{mode === "login" ? "No account yet? " : "Already have an account? "}</span>
        <button
          type="button"
          className="link"
          onClick={() => setMode(mode === "login" ? "register" : "login")}
        >
          <span>{mode === "login" ? "Create one" : "Log in"}</span>
        </button>
      </p>
      <p className="auth-fine">
        The demo is a shared account: anything you change there is visible to everyone. Passwords
        are hashed with bcrypt on the server.
      </p>
    </div>
  );
}
