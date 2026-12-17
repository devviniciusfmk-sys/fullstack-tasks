import { lazy, Suspense, useCallback, useEffect, useState } from "react";
import { clearAuth, enterDemo, readAuth, type SavedAuth, saveAuth, updateDisplayName } from "./api";
import { AuthScreen } from "./components/AuthScreen";
import { Workspace } from "./components/Workspace";
import { useTheme } from "./theme";

// The landing page carries the animation library; people who are signed in
// never download it.
const Landing = lazy(() =>
  import("./components/landing/Landing").then((m) => ({ default: m.Landing })),
);

/** `#signin` shows the login form; anything else shows the landing page. */
function readPage(): "home" | "signin" {
  return window.location.hash === "#signin" ? "signin" : "home";
}

/** Top level: the landing page and login, or the workspace once there is a saved login. */
export function App() {
  const { theme, toggleTheme } = useTheme();
  const [auth, setAuth] = useState<SavedAuth | null>(() => readAuth());
  const [demoBusy, setDemoBusy] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(readPage);

  useEffect(() => {
    const onHash = () => setPage(readPage());
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);

  const handleAuth = useCallback((email: string, token: string, displayName: string | null) => {
    saveAuth(token, email, displayName);
    setAuth({ token, email, displayName });
    setError("");
  }, []);

  const handleLogout = useCallback(() => {
    clearAuth();
    setAuth(null);
  }, []);

  async function handleDemo(): Promise<void> {
    setError("");
    setDemoBusy(true);
    try {
      const result = await enterDemo();
      handleAuth(result.user.email, result.token, result.user.displayName);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not open the demo.");
    } finally {
      setDemoBusy(false);
    }
  }

  async function handleSaveDisplayName(displayName: string): Promise<void> {
    const user = await updateDisplayName(displayName);
    if (!auth) return;
    saveAuth(auth.token, auth.email, user.displayName);
    setAuth({ ...auth, displayName: user.displayName });
  }

  if (!auth) {
    if (page === "home") {
      return (
        <Suspense fallback={null}>
          <Landing
            onDemo={handleDemo}
            onSignIn={() => {
              window.location.hash = "signin";
            }}
            busy={demoBusy}
            error={error}
          />
        </Suspense>
      );
    }
    return <AuthScreen onAuth={handleAuth} onDemo={handleDemo} busy={demoBusy} error={error} />;
  }

  return (
    <Workspace
      auth={auth}
      theme={theme}
      onToggleTheme={toggleTheme}
      onLogout={handleLogout}
      onSaveDisplayName={handleSaveDisplayName}
    />
  );
}
