"use client";

import { useLayoutEffect, useRef } from "react";

/** Fit the existing desktop composition as a unit, without changing its proportions. */
export function useBrasilHeroViewport() {
  const heroRef = useRef<HTMLElement>(null);
  const compositionRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const hero = heroRef.current, composition = compositionRef.current;
    if (!hero || !composition) return;
    const header = hero.closest(".bb-identity")?.querySelector<HTMLElement>(".br-header");
    const desktop = window.matchMedia("(min-width: 761px)");
    let frame = 0, disposed = false;

    const fit = () => {
      frame = 0;
      if (disposed) return;
      if (!desktop.matches) {
        hero.style.removeProperty("--bb-hero-viewport");
        hero.style.removeProperty("--bb-hero-fit");
        return;
      }
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const availableHeight = Math.max(1, viewportHeight - (header?.getBoundingClientRect().height ?? 100));
      // Layout dimensions stay unscaled. A small inset covers fractional font/box rounding.
      const naturalHeight = Math.max(composition.offsetHeight, composition.scrollHeight) + 2;
      const scale = Math.min(1, availableHeight / naturalHeight);
      hero.style.setProperty("--bb-hero-viewport", `${availableHeight}px`);
      hero.style.setProperty("--bb-hero-fit", `${scale}`);
    };
    const schedule = () => {
      if (!disposed && !frame) frame = requestAnimationFrame(fit);
    };
    const observer = new ResizeObserver(schedule);
    observer.observe(composition);
    if (header) observer.observe(header);
    window.addEventListener("resize", schedule);
    window.visualViewport?.addEventListener("resize", schedule);
    desktop.addEventListener("change", schedule);
    void document.fonts.ready.then(schedule);
    fit();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      desktop.removeEventListener("change", schedule);
      hero.style.removeProperty("--bb-hero-viewport");
      hero.style.removeProperty("--bb-hero-fit");
    };
  }, []);

  return { heroRef, compositionRef };
}
