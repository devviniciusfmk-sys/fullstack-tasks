import { Check, LogOut, Pencil, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { displayNameFor, initialsFor } from "../avatar";

interface AccountMenuProps {
  email: string;
  displayName: string | null;
  onSaveDisplayName: (displayName: string) => Promise<void>;
  onLogout: () => void;
}

/**
 * The avatar in the header: an initials circle that opens an account menu
 * with the display name (editable inline), the email and Log out. Closes
 * on Escape, on clicking outside, or after saving.
 */
export function AccountMenu({ email, displayName, onSaveDisplayName, onLogout }: AccountMenuProps) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(displayName ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const menuRef = useRef<HTMLDivElement>(null);

  const label = displayNameFor(displayName, email);
  const initials = initialsFor(displayName, email);

  useEffect(() => {
    if (!open) return;
    function onClickOutside(event: MouseEvent): void {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setOpen(false);
        setEditing(false);
      }
    }
    function onKeyDown(event: KeyboardEvent): void {
      if (event.key === "Escape") {
        setOpen(false);
        setEditing(false);
      }
    }
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  function startEditing(): void {
    setName(displayName ?? "");
    setError("");
    setEditing(true);
  }

  async function handleSave(event: FormEvent): Promise<void> {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await onSaveDisplayName(name.trim());
      setEditing(false);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the name.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="account-menu" ref={menuRef}>
      <button
        type="button"
        className="account-btn"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`Account menu for ${label}`}
      >
        <span className="avatar" aria-hidden="true">
          {initials}
        </span>
        <span className="account-text">
          <strong>{label}</strong>
          <small>{email}</small>
        </span>
      </button>
      {open ? (
        <div className="account-dropdown" role="menu" aria-label="Account">
          <p className="account-dropdown-name">{label}</p>
          <p className="account-dropdown-email">{email}</p>
          {editing ? (
            <form onSubmit={handleSave} className="account-name-form">
              <label htmlFor="display-name">Display name</label>
              <input
                className="input"
                id="display-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                maxLength={100}
                autoFocus
              />
              {error ? (
                <p role="alert" className="error">
                  {error}
                </p>
              ) : null}
              <div className="account-name-actions">
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  <Check className="i i-sm" />
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setEditing(false)}
                >
                  <X className="i i-sm" />
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <button type="button" className="menu-item" onClick={startEditing}>
              <Pencil className="i ia-tilt" />
              Change display name
            </button>
          )}
          <button type="button" className="menu-item" onClick={onLogout}>
            <LogOut className="i ia-nudge" />
            Log out
          </button>
        </div>
      ) : null}
    </div>
  );
}
