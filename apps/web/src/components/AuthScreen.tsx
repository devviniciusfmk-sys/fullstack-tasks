import { AuthForm } from "./AuthForm";
import { LogoMark } from "./Logo";

interface AuthScreenProps {
  onAuth: (email: string, token: string, displayName: string | null) => void;
  onDemo: () => void;
  busy: boolean;
  error: string;
}

const PREVIEW = [
  { title: "Prepare the client demo", meta: "Due today", tone: "today", priority: "high" },
  { title: "Review the pull request", meta: "Due tomorrow", tone: "", priority: "medium" },
  { title: "30 minutes of English practice", meta: "Repeats daily", tone: "", priority: "low" },
];

/** Login page: the form on the left, a small live-looking preview on the right. */
export function AuthScreen({ onAuth, onDemo, busy, error }: AuthScreenProps) {
  return (
    <div className="auth">
      <main className="auth-side">
        <a className="brand" href="#home" aria-label="NextUp home">
          <LogoMark size={24} />
          <span className="brand-name">NextUp</span>
        </a>
        <div className="auth-form-wrap">
          {busy ? (
            <p role="status" className="auth-status">
              Opening the demo… the free server can take up to a minute to wake up.
            </p>
          ) : null}
          {error ? (
            <p role="alert" className="error">
              {error}
            </p>
          ) : null}
          <AuthForm onAuth={onAuth} onDemo={onDemo} />
        </div>
        <p className="auth-credit">
          Built with React, Node and PostgreSQL ·{" "}
          <a href="https://github.com/devviniciusfmk-sys/fullstack-tasks">Source on GitHub</a>
        </p>
      </main>
      <aside className="auth-art" aria-hidden="true">
        <blockquote>
          A task list tells you everything you could do. <b>NextUp tells you what to do next</b>,
          and why.
        </blockquote>
        <div className="preview">
          <div className="preview-next">
            <span className="panel-label">Up next</span>
            <strong>Prepare the client demo</strong>
            <span>High priority and due today.</span>
          </div>
          <ul>
            {PREVIEW.map((item) => (
              <li key={item.title}>
                <span className={`check p-${item.priority}`} />
                <span>
                  {item.title}
                  <small className={item.tone}>{item.meta}</small>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  );
}
