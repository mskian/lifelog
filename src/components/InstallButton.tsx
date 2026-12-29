import { memo, useEffect, useState } from "react";
import { Download } from "lucide-react";
import { notify } from "./Toast";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: string }>;
};

type InstallableNavigator = Navigator & {
  install?: () => Promise<void>;
};

let deferredInstall: InstallPromptEvent | undefined;

function emitInstallState() {
  window.dispatchEvent(new CustomEvent("lifelog-install-change"));
}

function isStandalone(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function supportsNativeInstall(): boolean {
  return typeof (navigator as InstallableNavigator).install === "function";
}

window.addEventListener("beforeinstallprompt", (event) => {
  deferredInstall = event as InstallPromptEvent;
  emitInstallState();
});

window.addEventListener("appinstalled", () => {
  deferredInstall = undefined;
  emitInstallState();
});

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/sw.js")
      .catch(() => notify("Offline page unavailable.", "warning"));
  });
}

export const InstallButton = memo(function InstallButton({
  compact = false,
  mobileOnly = false,
}: {
  compact?: boolean;
  mobileOnly?: boolean;
}) {
  const [installed, setInstalled] = useState(isStandalone);
  const [ready, setReady] = useState(
    () => Boolean(deferredInstall) || supportsNativeInstall(),
  );

  useEffect(() => {
    const sync = () => {
      setInstalled(isStandalone());
      setReady(Boolean(deferredInstall) || supportsNativeInstall());
    };
    const onInstalled = () => {
      setInstalled(true);
      setReady(false);
      notify("LifeLog installed.", "success");
    };
    const displayMedia = matchMedia("(display-mode: standalone)");
    window.addEventListener("lifelog-install-change", sync);
    window.addEventListener("appinstalled", onInstalled);
    displayMedia.addEventListener?.("change", sync);
    return () => {
      window.removeEventListener("lifelog-install-change", sync);
      window.removeEventListener("appinstalled", onInstalled);
      displayMedia.removeEventListener?.("change", sync);
    };
  }, []);

  if (installed || !ready) return null;

  const classes = [
    "btn-subtle",
    compact ? "w-full" : "",
    mobileOnly ? "mobile-only-inline" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button
      type="button"
      className={classes}
      onClick={async () => {
        const nav = navigator as InstallableNavigator;
        if (typeof nav.install === "function") {
          try {
            await nav.install();
            setInstalled(true);
            setReady(false);
            return;
          } catch {}
        }
        const promptEvent = deferredInstall;
        if (!promptEvent) {
          setReady(false);
          notify(
            "Use your browser’s Install app or Add to Home Screen option if available.",
            "info",
          );
          return;
        }
        deferredInstall = undefined;
        emitInstallState();
        try {
          await promptEvent.prompt();
          const choice = await promptEvent.userChoice;
          if (choice.outcome === "accepted") {
            setInstalled(true);
          }
        } catch {
          notify(
            "Use your browser’s Install app or Add to Home Screen option if available.",
            "info",
          );
        }
      }}
    >
      <Download />
      <span>Install app</span>
    </button>
  );
});
