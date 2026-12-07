"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import "@/app/brasil-loader.css";
import { BrasilIntroVideo } from "./brasil-intro-video";
import { loaderCriticalStyles } from "./brasil-intro-first-frame";

export function BrasilLoader() {
  const [visible, setVisible] = useState(true);
  const [leaving, setLeaving] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const completed = useRef(false);
  const finish = useCallback(() => {
    if (completed.current) return;
    completed.current = true;
    setLeaving(true);
  }, []);

  useLayoutEffect(() => {
    if (!leaving) return;
    // Keep a fallback for background tabs or interrupted CSS transitions.
    const timeout = window.setTimeout(() => setVisible(false), 900);
    return () => window.clearTimeout(timeout);
  }, [leaving]);

  useLayoutEffect(() => {
    if (!visible) return;
    const node = dialog.current;
    if (!node) return;
    const overflow = document.body.style.overflow;
    const restoration = window.history.scrollRestoration;
    window.history.scrollRestoration = "manual";
    // The server renders it open so the hero cannot flash before hydration.
    // Promote that initial non-modal dialog to the browser's modal top layer.
    node.close();
    node.showModal();
    document.body.style.overflow = "hidden";
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
    const firstFrame = window.requestAnimationFrame(() => window.scrollTo({ top: 0, left: 0, behavior: "instant" }));
    const timeout = window.setTimeout(finish, 10000);
    return () => {
      window.clearTimeout(timeout);
      window.cancelAnimationFrame(firstFrame);
      node.close();
      document.body.style.overflow = overflow;
      window.history.scrollRestoration = restoration;
      if (completed.current) {
        document.getElementById("br-hero-title")?.focus({ preventScroll: true });
        window.scrollTo({ top: 0, left: 0, behavior: "instant" });
      }
    };
  }, [finish, visible]);

  if (!visible) return null;
  return <><style>{loaderCriticalStyles}</style><dialog ref={dialog} open className="bb-loader" data-state={leaving ? "leaving" : "playing"} aria-label="Boas-vindas à Brasil Burguer" onCancel={event => { event.preventDefault(); finish(); }} onTransitionEnd={event => {
    if (leaving && event.target === event.currentTarget && event.propertyName === "opacity") setVisible(false);
  }}>
    <div className="bb-loader-scene">
      <BrasilIntroVideo playing={!leaving} onComplete={finish} onError={finish}/>
    </div>
  </dialog></>;
}
