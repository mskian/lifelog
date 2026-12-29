import { useEffect, useRef } from "react";

export function useScreenLock(refresh: () => Promise<void>, warn: () => void) {
  const refreshRef = useRef(refresh);
  const warnRef = useRef(warn);
  refreshRef.current = refresh;
  warnRef.current = warn;

  useEffect(() => {
    let last = Date.now();
    let checked = last;
    let warning = 0;
    let expiry = 0;

    function close() {
      document.documentElement.hidden = true;
      location.reload();
    }

    function arm() {
      clearTimeout(warning);
      clearTimeout(expiry);
      warning = window.setTimeout(() => warnRef.current(), 29 * 60000);
      expiry = window.setTimeout(close, 30 * 60000);
    }

    function interaction(event: Event) {
      if (!event.isTrusted) return;
      const now = Date.now();
      if (now - last >= 1800000) {
        close();
        return;
      }
      if (now - last < 1000) return;
      last = now;
      arm();
      if (now - checked >= 300000 && navigator.onLine) {
        checked = now;
        void refreshRef.current().catch(() => {
          checked = Date.now() - 240000;
        });
      }
    }

    function visible() {
      if (
        document.visibilityState === "visible" &&
        Date.now() - last >= 1800000
      ) {
        close();
      }
    }

    arm();
    const events = ["pointerdown", "keydown", "wheel"];
    for (const name of events) {
      window.addEventListener(name, interaction, { passive: true });
    }
    document.addEventListener("visibilitychange", visible);

    return () => {
      clearTimeout(warning);
      clearTimeout(expiry);
      for (const name of events) {
        window.removeEventListener(name, interaction);
      }
      document.removeEventListener("visibilitychange", visible);
    };
  }, []);
}
