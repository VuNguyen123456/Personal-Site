import { flushSync } from "react-dom";

const SWITCHING_CLASS = "theme-switching";
let latestTransition: ViewTransition | null = null;

/** Smooth cross-fade when palette or dark/light mode changes (respects reduced motion). */
export function withThemeTransition(update: () => void): void {
  if (typeof document === "undefined") {
    update();
    return;
  }

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    update();
    return;
  }

  if ("startViewTransition" in document) {
    const root = document.documentElement;
    root.classList.add(SWITCHING_CLASS);
    // flushSync: the new palette must be on the page before the browser starts fading to it.
    const transition = document.startViewTransition(() => {
      flushSync(update);
    });
    latestTransition = transition;
    const finish = () => {
      // A newer switch may have replaced this one; let that one clean up.
      if (latestTransition === transition) root.classList.remove(SWITCHING_CLASS);
    };
    transition.finished.then(finish, finish);
    return;
  }

  update();
}
