import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function ModalDialog({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === ref.current) close();
      }}
      className="modal-sheet"
    >
      <div className="modal-panel">
        <div className="modal-head">
          <h2>{title}</h2>
          <button
            type="button"
            className="btn-icon"
            onClick={close}
            aria-label="Close"
          >
            <X />
          </button>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </dialog>
  );
}
