import { useCallback, useState } from "react";
import { clearAuth, enterDemo, readAuth, type SavedAuth, saveAuth, updateDisplayName } from "./api";
import { AuthScreen } from "./components/AuthScreen";
import { Workspace } from "./components/Workspace";
import { useTheme } from "./theme";

/** Top level: the login page, or the workspace once there is a saved login. */
export function App() {
  const { theme, toggleTheme } = useTheme();
  const [auth, setAuth] = useState<SavedAuth | null>(() => readAuth());
  const [demoBusy, setDemoBusy] = useState(false);
  const [error, setError] = useState("");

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
