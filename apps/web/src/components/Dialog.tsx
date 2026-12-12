'use client';

import { useEffect, useRef, type ReactNode } from 'react';

/** The browser's own modal dialog: it traps focus, closes on Escape and hides the page behind it. */
export const Dialog = ({
  title, slim = false, onClose, children,
}: { title: string; slim?: boolean; onClose: () => void; children: ReactNode }) => {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className={slim ? 'slim' : undefined}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="card dlg">{children}</div>
    </dialog>
  );
};
