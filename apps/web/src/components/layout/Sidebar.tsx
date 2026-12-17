import {
  CalendarRange,
  CircleCheck,
  ClockAlert,
  Inbox,
  type LucideIcon,
  Moon,
  Search,
  Sun,
  Trash2,
  X,
} from "lucide-react";
import type { Theme } from "../../theme";
import { VIEW_TITLES, type View } from "../../views";
import { AccountMenu } from "../AccountMenu";
import { LogoMark } from "../Logo";

interface NavItem {
  id: View;
  icon: LucideIcon;
  /** Hover gesture from motion.css. */
  anim: string;
}

const MAIN_VIEWS: NavItem[] = [
  { id: "all", icon: Inbox, anim: "ia-drop" },
  { id: "today", icon: Sun, anim: "ia-spin" },
  { id: "week", icon: CalendarRange, anim: "ia-flip" },
  { id: "overdue", icon: ClockAlert, anim: "ia-shake" },
];

const ARCHIVE_VIEWS: NavItem[] = [
  { id: "completed", icon: CircleCheck, anim: "ia-pop" },
  { id: "trash", icon: Trash2, anim: "ia-shake" },
];

interface SidebarProps {
  view: View;
  counts: Record<View, number>;
  onSelectView: (view: View) => void;
  onOpenPalette: () => void;
  theme: Theme;
  onToggleTheme: () => void;
  email: string;
  displayName: string | null;
  onSaveDisplayName: (name: string) => Promise<void>;
  onLogout: () => void;
  /** Mobile drawer: shows a close button and closes after picking a view. */
  onClose?: () => void;
}

export function Brand() {
  return (
    <span className="brand">
      <LogoMark size={24} />
      <span className="brand-name">NextUp</span>
    </span>
  );
}

export function Sidebar(props: SidebarProps) {
  const { view, counts, onSelectView, onClose } = props;

  function renderItem(item: NavItem) {
    const count = counts[item.id];
    return (
      <button
        key={item.id}
        type="button"
        className="nav-item"
        aria-current={view === item.id ? "page" : undefined}
        onClick={() => {
          onSelectView(item.id);
          onClose?.();
        }}
      >
        <item.icon className={`i ${item.anim}`} aria-hidden="true" />
        {VIEW_TITLES[item.id]}
        {count > 0 ? (
          <span className={`count num${item.id === "overdue" ? " is-late" : ""}`}>{count}</span>
        ) : null}
      </button>
    );
  }

  return (
    <aside className="sidebar" aria-label="Sidebar">
      <div className="sidebar-head">
        <Brand />
        {onClose ? (
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close menu">
            <X className="i" />
          </button>
        ) : null}
      </div>
      <button
        type="button"
        className="cmd-trigger"
        onClick={() => {
          onClose?.();
          props.onOpenPalette();
        }}
      >
        <Search className="i ia-tilt" aria-hidden="true" />
        <span>Search or add…</span>
        <kbd>⌘K</kbd>
      </button>
      <nav className="nav" aria-label="Views">
        {MAIN_VIEWS.map(renderItem)}
      </nav>
      <p className="nav-label">Archive</p>
      <nav className="nav" aria-label="Archive">
        {ARCHIVE_VIEWS.map(renderItem)}
      </nav>
      <div className="sidebar-foot">
        <AccountMenu
          email={props.email}
          displayName={props.displayName}
          onSaveDisplayName={props.onSaveDisplayName}
          onLogout={props.onLogout}
        />
        <button
          type="button"
          className="icon-btn"
          onClick={props.onToggleTheme}
          aria-label={`Switch to ${props.theme === "light" ? "dark" : "light"} mode`}
          title="Toggle theme (D)"
        >
          {props.theme === "light" ? <Moon className="i ia-tilt" /> : <Sun className="i ia-spin" />}
        </button>
      </div>
    </aside>
  );
}
