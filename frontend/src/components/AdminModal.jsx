/*
 * Purpose: The confirmation dialog the officer admin pages share, and its Cancel / confirm button row.
 * Authentication/Authorization Requirements: None; callers decide when it opens.
 * Expected Request Information: Whether it is open, a title, a close callback, and its contents.
 * Expected Response Information: A modal <dialog>; every way of closing it calls onClose.
 */

import { useEffect, useId } from "react";
import { useModalDialog } from "../hooks/useModalDialog";

/*
 * @behavior A small confirmation dialog. The element marked data-autofocus takes focus when it opens;
 *           every way of closing it calls onClose.
 */
export function Modal({ open, title, onClose, children }) {
  const { dialogProps, close } = useModalDialog(open, onClose);
  const titleId = useId();

  useEffect(() => {
    if (open)
      dialogProps.ref.current?.querySelector("[data-autofocus]")?.focus();
  }, [open, dialogProps.ref]);

  return (
    <dialog
      className="shopAdmin__modal"
      aria-labelledby={titleId}
      {...dialogProps}
    >
      {open && (
        <>
          <h2 id={titleId} className="shopAdmin__modalTitle">
            {title}
          </h2>
          {children(close)}
        </>
      )}
    </dialog>
  );
}

export function ModalButtons({ close, confirmLabel, danger = false, onConfirm }) {
  return (
    <div className="shopAdmin__modalButtons">
      <button
        type="button"
        className="shopAdmin__button"
        data-autofocus
        onClick={close}
      >
        Cancel
      </button>
      <button
        type="button"
        className={
          danger
            ? "shopAdmin__button shopAdmin__button--danger"
            : "shopAdmin__button shopAdmin__button--primary"
        }
        onClick={() => {
          close();
          onConfirm();
        }}
      >
        {confirmLabel}
      </button>
    </div>
  );
}
