"use client";

import { useEffect, useRef, type ReactNode } from "react";

type FocusTrapProps = {
  children: ReactNode;
  active: boolean;
};

/**
 * FocusTrap membatasi navigasi keyboard (Tab / Shift+Tab) agar tetap berada di dalam elemen children.
 */
export function FocusTrap({ children, active }: FocusTrapProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!active) return;

    const root = rootRef.current;
    if (!root) return;

    const getTabbableElements = () => {
      return Array.from(
        root.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => {
        const style = window.getComputedStyle(el);
        return (
          !el.hasAttribute("disabled") &&
          el.getAttribute("aria-hidden") !== "true" &&
          style.display !== "none" &&
          style.visibility !== "hidden"
        );
      });
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;

      const tabbables = getTabbableElements();
      if (tabbables.length === 0) {
        e.preventDefault();
        return;
      }

      const first = tabbables[0];
      const last = tabbables[tabbables.length - 1];

      // Jika fokus saat ini berada di luar root (misal karena pertama kali buka), arahkan ke first
      if (!root.contains(document.activeElement)) {
        e.preventDefault();
        first.focus();
        return;
      }

      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        if (document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [active]);

  return <div ref={rootRef} className="contents">{children}</div>;
}
