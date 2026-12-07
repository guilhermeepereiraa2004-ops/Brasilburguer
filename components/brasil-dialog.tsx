"use client";
import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
export function BrasilDialog({ titleId, label, className = "", children, onClose, closeDisabled = false }: { titleId: string; label: string; className?: string; children: ReactNode; onClose: () => void; closeDisabled?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    const previous = document.activeElement, overflow = document.body.style.overflow;
    node.showModal(); document.body.style.overflow = "hidden";
    return () => { node.close(); document.body.style.overflow = overflow; if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true }); };
  }, []);
  return <dialog ref={dialog} className={`br-dialog ${className}`} aria-labelledby={titleId}
    onCancel={event => { event.preventDefault(); if (!closeDisabled) onClose(); }}
    onKeyDown={event => {
      if (event.key !== "Tab") return;
      const controls = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not(:disabled),a[href],input:not(:disabled),select:not(:disabled),textarea:not(:disabled),summary,[tabindex="0"]')].filter(node => node.getClientRects().length > 0);
      const first = controls[0], last = controls.at(-1);
      if (!first) { event.preventDefault(); return; }
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }}
    onClick={event => { if (closeDisabled || event.target !== event.currentTarget) return; const r = event.currentTarget.getBoundingClientRect(); if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) onClose(); }}>
    <button type="button" className="br-dialog-close" aria-label={label} onClick={onClose} disabled={closeDisabled} autoFocus><X size={22}/></button>{children}
  </dialog>;
}
