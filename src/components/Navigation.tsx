import { memo } from "react";
import {
  BookOpen,
  ChartNoAxesCombined,
  LayoutDashboard,
  LogOut,
  Plus,
  SquarePen,
} from "lucide-react";
import { APP_VERSION, isValidEntryId } from "../lib/journal";
import { BrandMark } from "./Brand";
import { InstallButton } from "./InstallButton";
import { ThemeSwitcher } from "./ThemeSwitcher";

export type RouteKey = "dashboard" | "new" | "entries" | "recap" | "read";

export function getRoute(): RouteKey {
  if (location.hash.startsWith("#entry/")) return "read";
  if (location.hash === "#recap") return "recap";
  if (location.hash === "#entries") return "entries";
  if (location.hash === "#new") return "new";
  return "dashboard";
}

export function getRouteEntryId(): string {
  if (!location.hash.startsWith("#entry/")) return "";
  const raw = location.hash.slice(7).trim();
  return isValidEntryId(raw) ? raw : "";
}

export function navigate(page: Exclude<RouteKey, "read">) {
  location.hash = page;
}

export function navigateToEntry(id: string) {
  if (!isValidEntryId(id)) return;
  location.hash = "entry/" + id;
}

const navItems = [
  ["dashboard", "Overview", LayoutDashboard],
  ["entries", "Entries", BookOpen],
  ["recap", "Recap", ChartNoAxesCombined],
] as const;

const mobileItems = [
  ["dashboard", "Overview", LayoutDashboard],
  ["new", "Write", SquarePen],
  ["entries", "Entries", BookOpen],
  ["recap", "Recap", ChartNoAxesCombined],
] as const;

function activateTab(current: RouteKey, target: Exclude<RouteKey, "read">) {
  if (current === target) {
    document.querySelector(".workspace-scroll")?.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  } else {
    navigate(target);
  }
}

export const SidebarRail = memo(function SidebarRail({
  view,
  disabled,
  name,
  onSignOut,
}: {
  view: RouteKey;
  disabled: boolean;
  name: string;
  onSignOut: () => void;
}) {
  return (
    <aside className="sidebar-rail" aria-label="Sidebar">
      <div className="sidebar-top">
        <div className="sidebar-brand-row">
          <BrandMark />
          <span className="version-tag">v{APP_VERSION}</span>
        </div>
        <button
          type="button"
          className="btn-primary sidebar-compose"
          disabled={disabled}
          aria-current={view === "new" ? "page" : undefined}
          onClick={() => activateTab(view, "new")}
        >
          <Plus />
          <span>New entry</span>
        </button>
        <nav className="sidebar-nav" aria-label="Primary navigation">
          {navItems.map(([key, title, Icon]) => {
            const active = view === key || (key === "entries" && view === "read");
            return (
              <button
                key={key}
                type="button"
                disabled={disabled}
                className="sidebar-link"
                aria-current={active ? "page" : undefined}
                onClick={() => activateTab(view, key)}
              >
                <Icon />
                <span>{title}</span>
              </button>
            );
          })}
        </nav>
      </div>

      <div className="sidebar-bottom">
        <InstallButton compact />
        <div className="sidebar-theme-row">
          <span className="sidebar-meta-label">Appearance</span>
          <ThemeSwitcher variant="segmented" />
        </div>
        <div className="sidebar-account">
          <div className="account-identity">
            <span className="account-avatar" aria-hidden="true">
              {name.trim().charAt(0).toUpperCase() || "L"}
            </span>
            <span className="account-name" title={name}>
              {name}
            </span>
          </div>
          <button
            type="button"
            className="btn-icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
          >
            <LogOut />
          </button>
        </div>
      </div>
    </aside>
  );
});

export const MobileDock = memo(function MobileDock({
  view,
  disabled,
}: {
  view: RouteKey;
  disabled: boolean;
}) {
  return (
    <nav className="mobile-dock" aria-label="Main navigation">
      {mobileItems.map(([key, title, Icon]) => {
        const active = view === key || (key === "entries" && view === "read");
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            className="dock-tab"
            aria-current={active ? "page" : undefined}
            onClick={() => activateTab(view, key)}
          >
            <Icon />
            <span>{title}</span>
          </button>
        );
      })}
    </nav>
  );
});
