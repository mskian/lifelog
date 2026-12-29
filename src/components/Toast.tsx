import { useEffect, useState } from "react";
import {
  CircleCheck,
  CircleAlert,
  TriangleAlert,
  Info,
} from "lucide-react";

const signalIcons = {
  success: CircleCheck,
  error: CircleAlert,
  warning: TriangleAlert,
  info: Info,
};

export type NoticeType = keyof typeof signalIcons;
type Notice = { message: string; type: NoticeType };

export function notify(message: string, type: NoticeType = "error") {
  window.dispatchEvent(
    new CustomEvent("lifelog-notice", { detail: { message, type } }),
  );
}

export function ToastHost() {
  const [notice, setNotice] = useState<Notice>();

  useEffect(() => {
    let timer = 0;

    function show(event: Event) {
      setNotice((event as CustomEvent<Notice>).detail);
      clearTimeout(timer);
      timer = window.setTimeout(() => setNotice(undefined), 2800);
    }

    function offline() {
      notify("You’re offline. Reconnect to save changes.", "warning");
    }

    function online() {
      notify("Back online.", "success");
    }

    window.addEventListener("lifelog-notice", show);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("lifelog-notice", show);
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, []);

  if (!notice) return null;
  const Icon = signalIcons[notice.type];

  return (
    <div className="toast-layer">
      <aside
        role={notice.type === "error" ? "alert" : "status"}
        className={"toast-banner toast-" + notice.type}
      >
        <Icon />
        <span>{notice.message}</span>
      </aside>
    </div>
  );
}
