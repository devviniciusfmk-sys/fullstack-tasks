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
    <section className="card auth-card">
      <h2>{mode === "login" ? "Log in" : "Create your account"}</h2>
      <p className="auth-note">
        Your tasks are private to your account. Passwords are hashed on the server, never stored as
        plain text.
      </p>
      <form onSubmit={handleSubmit} className="task-form">
        <div className="field">
          <label htmlFor="auth-email">Email</label>
          <input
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
        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {mode === "login" ? <LogIn size={16} /> : <UserPlus size={16} />}
          {mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
      <p className="auth-note">
        {mode === "login" ? (
          <>
            No account yet?{" "}
            <button type="button" className="auth-toggle" onClick={() => setMode("register")}>
              Create one
            </button>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <button type="button" className="auth-toggle" onClick={() => setMode("login")}>
              Log in
            </button>
          </>
        )}
      </p>
      <div className="auth-demo">
        <p className="auth-note">Just looking around?</p>
        <button
          type="button"
          className="btn btn-secondary btn-block"
          onClick={onDemo}
          disabled={busy}
        >
          <Play size={16} />
          Try the demo — no account needed
        </button>
        <p className="auth-note auth-demo-note">
          Shared demo account — anything you change is visible to everyone.
        </p>
      </div>
    </section>
  );
}
