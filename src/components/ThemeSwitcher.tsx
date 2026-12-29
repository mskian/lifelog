import { memo, useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Monitor, Moon, Sun } from "lucide-react";

const themes = [
  ["system", "System", Monitor],
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
] as const;

type ThemeMode = (typeof themes)[number][0];

function readTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem("lifelog-theme");
    if (saved === "light" || saved === "dark" || saved === "system") {
      return saved;
    }
  } catch {}
  return "system";
}

function applyTheme(mode: ThemeMode) {
  document.documentElement.dataset.theme = mode;
  try {
    localStorage.setItem("lifelog-theme", mode);
  } catch {}
  window.dispatchEvent(
    new CustomEvent("lifelog-theme-change", { detail: mode }),
  );
}

document.documentElement.dataset.theme = readTheme();

export const ThemeSwitcher = memo(function ThemeSwitcher({
  variant = "menu",
}: {
  variant?: "menu" | "segmented";
}) {
  const [mode, setMode] = useState<ThemeMode>(readTheme);
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = (event: Event) => {
      setMode((event as CustomEvent<ThemeMode>).detail);
    };
    window.addEventListener("lifelog-theme-change", sync);
    return () => window.removeEventListener("lifelog-theme-change", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", handleOutside);
    return () => document.removeEventListener("pointerdown", handleOutside);
  }, [open]);

  if (variant === "segmented") {
    return (
      <div className="theme-segmented" role="group" aria-label="Color scheme">
        {themes.map(([key, name, Icon]) => (
          <button
            key={key}
            type="button"
            aria-label={name + " theme"}
            title={name}
            aria-pressed={key === mode}
            onClick={() => applyTheme(key)}
          >
            <Icon />
          </button>
        ))}
      </div>
    );
  }

  const [, label, ActiveIcon] =
    themes.find((item) => item[0] === mode) || themes[0];

  return (
    <div
      ref={root}
      className="theme-menu"
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setOpen(false);
          root.current?.querySelector("button")?.focus();
        }
      }}
    >
      <button
        type="button"
        className="btn-ghost theme-trigger"
        aria-label="Theme"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <ActiveIcon />
        <span className="theme-trigger-label">{label}</span>
        <ChevronDown className="theme-chevron" />
      </button>
      {open && (
        <div className="theme-popover" role="group" aria-label="Color scheme">
          {themes.map(([key, name, Icon]) => (
            <button
              key={key}
              type="button"
              aria-pressed={key === mode}
              onClick={() => {
                applyTheme(key);
                setOpen(false);
                root.current?.querySelector("button")?.focus();
              }}
            >
              <Icon />
              <span>{name}</span>
              {key === mode && <Check className="theme-check" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
});
